import json
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.ai import AIConversation, AIToolExecutionLog, Consultation, MedicalDocument
from app.models.clinical import Appointment, AppointmentStatus
from app.models.hospital import Department
from app.models.user import Doctor, Patient, User
from app.services.ai_provider import generate_llm_response


def log_ai_tool(
    db: Session,
    user: Optional[User],
    agent_name: str,
    tool_name: str,
    input_summary: str,
    output_summary: str,
    status: str = "success",
) -> None:
    """Record an AI agent tool execution in the database."""
    entry = AIToolExecutionLog(
        user_id=user.id if user else None,
        agent_name=agent_name,
        tool_name=tool_name,
        input_summary=input_summary[:500],
        output_summary=output_summary[:500],
        status=status,
    )
    db.add(entry)
    db.commit()


def run_receptionist_agent(
    db: Session,
    user: User,
    message: str,
    language: str = "en",
) -> Dict[str, Any]:
    """
    Module 1: AI Hospital Receptionist (English & Hindi).
    Answers department/fee questions from live DB, routes patients, and flags escalations.
    """
    msg_lower = message.lower()
    departments = db.query(Department).all()
    doctors = db.query(Doctor).all()

    log_ai_tool(
        db,
        user,
        "ReceptionistAgent",
        "query_departments_and_doctors",
        f"language={language}",
        f"Loaded {len(departments)} departments and {len(doctors)} doctors",
    )

    citations = ["Hospital Department Directory (Live DB)", "Doctor Roster & INR Fee Schedule (Live DB)"]
    escalated = False

    # Check for emergency or complex escalation keywords
    escalation_keywords = ["emergency", "chest pain", "bleeding", "unconscious", "complaint", "refund", "human", "staff", "आपातकाल", "दर्द"]
    if any(kw in msg_lower for kw in escalation_keywords):
        escalated = True
        log_ai_tool(
            db,
            user,
            "ReceptionistAgent",
            "escalate_to_human_staff",
            message,
            "Flagged for immediate human receptionist/triage attention",
        )
        if language == "hi":
            reply = (
                "यह मामला महत्वपूर्ण प्रतीत होता है। मैंने आपका अनुरोध हमारे मानव रिसेप्शन और ट्रायज स्टाफ को भेज दिया है। "
                "यदि यह चिकित्सा आपातकाल है, तो कृपया तुरंत +91-80-4123-4567 पर कॉल करें या इमरजेंसी डेस्क पर जाएं।"
            )
        else:
            reply = (
                "I have escalated your request to our human reception & triage staff for priority assistance. "
                "If this is a medical emergency, please call +91-80-4123-4567 immediately or visit our Emergency Desk."
            )
    else:
        dept_lines = [
            f"- {d.name} ({d.name_hi or d.name}): ₹{d.consultation_fee_inr} — {d.description}"
            for d in departments
        ]
        doc_lines = [
            f"- {doc.user.full_name} ({doc.department.name}) — ₹{doc.consultation_fee_inr} ({'Available' if doc.is_available else 'Unavailable'})"
            for doc in doctors
        ]
        context = "Departments:\n" + "\n".join(dept_lines) + "\n\nDoctors:\n" + "\n".join(doc_lines)

        llm_reply = generate_llm_response(
            system_instruction=(
                f"You are the RishHealth AI Hospital Receptionist in Bengaluru, India. "
                f"Respond in {'Hindi (Devanagari)' if language == 'hi' else 'English'}. "
                "Use ONLY the hospital data provided below. Never invent doctors or fees. "
                "If the user wants to book an appointment, guide them to use the 'Book Appointment' button or share preferred doctor & date."
            ),
            prompt=f"Hospital Data:\n{context}\n\nPatient/Visitor Question: {message}",
        )

        if llm_reply:
            reply = llm_reply
        else:
            # Deterministic local fallback using live DB records
            if any(w in msg_lower for w in ["fee", "cost", "price", "charge", "शुल्क", "फीस"]):
                if language == "hi":
                    reply = "हमारे विभागों का परामर्श शुल्क (INR):\n" + "\n".join(
                        f"• {d.name_hi or d.name}: ₹{d.consultation_fee_inr}" for d in departments
                    )
                else:
                    reply = "Here are our consultation fees (in INR):\n" + "\n".join(
                        f"• {d.name}: ₹{d.consultation_fee_inr}" for d in departments
                    )
            elif any(w in msg_lower for w in ["heart", "chest", "cardio", "bp", "हृदय"]):
                cardio = next((d for d in doctors if "Cardio" in d.department.name), doctors[0])
                reply = (
                    f"For heart or blood pressure concerns, we recommend **Cardiology** with {cardio.user.full_name} "
                    f"(Consultation Fee: ₹{cardio.consultation_fee_inr}). You can book an appointment directly from the Appointments tab."
                )
            elif any(w in msg_lower for w in ["child", "baby", "kid", "paed", "बच्चे"]):
                paed = next((d for d in doctors if "Paed" in d.department.name), doctors[0])
                reply = (
                    f"For child healthcare, we recommend **Paediatrics** with {paed.user.full_name} "
                    f"(Consultation Fee: ₹{paed.consultation_fee_inr})."
                )
            else:
                if language == "hi":
                    reply = (
                        "नमस्ते! RishHealth हॉस्पिटल में आपका स्वागत है। हमारे मुख्य विभाग हैं:\n"
                        + "\n".join(f"• {d.name_hi or d.name} (₹{d.consultation_fee_inr})" for d in departments)
                        + "\nअपॉइंटमेंट बुक करने के लिए कृपया 'Book Appointment' बटन का उपयोग करें।"
                    )
                else:
                    reply = (
                        "Namaste! Welcome to RishHealth Multispeciality Hospital. Available departments:\n"
                        + "\n".join(f"• {d.name} (₹{d.consultation_fee_inr})" for d in departments)
                        + "\n\nYou can ask me about consultation fees, doctors, or click 'Book Appointment' to schedule a visit."
                    )

    conv = AIConversation(
        user_id=user.id,
        agent_type="receptionist",
        language=language,
        user_message=message,
        assistant_reply=reply,
        citations=json.dumps(citations),
        escalated_to_human=escalated,
    )
    db.add(conv)
    db.commit()

    return {
        "agent": "ReceptionistAgent",
        "reply": reply,
        "citations": citations,
        "escalated_to_human": escalated,
        "disclaimer": "Administrative & scheduling assistance only.",
    }


def run_patient_assistant_agent(
    db: Session,
    user: User,
    message: str,
    language: str = "en",
) -> Dict[str, Any]:
    """
    Module 2: AI Patient Assistant.
    Strictly scoped to the authenticated patient's own records. Never diagnoses or prescribes.
    """
    patient = db.query(Patient).filter(Patient.user_id == user.id).first()
    if not patient:
        return {
            "agent": "PatientAssistantAgent",
            "reply": "Patient profile not found for this account.",
            "citations": [],
            "escalated_to_human": False,
            "disclaimer": "General educational information only. Not a medical diagnosis.",
        }

    appts = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient.id)
        .order_by(Appointment.id.desc())
        .limit(5)
        .all()
    )
    docs = (
        db.query(MedicalDocument)
        .filter(MedicalDocument.patient_id == patient.id)
        .order_by(MedicalDocument.id.desc())
        .limit(5)
        .all()
    )

    log_ai_tool(
        db,
        user,
        "PatientAssistantAgent",
        "fetch_own_patient_records",
        f"patient_id={patient.id}",
        f"Loaded {len(appts)} appointments and {len(docs)} documents",
    )

    citations = [
        f"Patient Record (ABHA: {patient.abha_id or 'N/A'})",
        f"{len(appts)} Personal Appointments",
        f"{len(docs)} Uploaded Medical Documents",
    ]

    appt_summary = "\n".join(
        f"- {a.appointment_date} {a.appointment_time} with {a.doctor.user.full_name} ({a.status.value})"
        for a in appts
    ) or "No appointments found."

    doc_summary = "\n".join(
        f"- {d.filename} ({d.document_type}, {d.report_date}): {d.patient_explanation or d.clinical_summary}"
        for d in docs
    ) or "No uploaded documents found."

    llm_reply = generate_llm_response(
        system_instruction=(
            "You are the RishHealth Patient Assistant. Explain the patient's appointments and medical documents in simple, empathetic language. "
            "CRITICAL SAFETY RULE: Never diagnose any disease, never prescribe or change medication, and always clearly distinguish general educational information from advice requiring a qualified doctor."
        ),
        prompt=f"Appointments:\n{appt_summary}\n\nDocuments:\n{doc_summary}\n\nPatient Question: {message}",
    )

    if llm_reply:
        reply = llm_reply
    else:
        msg_lower = message.lower()
        if any(w in msg_lower for w in ["appointment", "visit", "schedule", "अपॉइंटमेंट"]):
            reply = f"Here are your recent & upcoming appointments:\n{appt_summary}"
        elif any(w in msg_lower for w in ["report", "document", "lab", "hba1c", "explain", "रिपोर्ट"]):
            reply = (
                f"Here is a simple explanation of your medical documents:\n{doc_summary}\n\n"
                "Note: This is general educational information — please consult your doctor for medical advice."
            )
        else:
            reply = (
                f"Hello {user.full_name}! I can help you view your appointments or explain your uploaded lab reports in simple language.\n\n"
                f"**Upcoming/Recent Appointments:**\n{appt_summary}\n\n"
                f"**Latest Documents:**\n{doc_summary}\n\n"
                "Remember: I cannot diagnose conditions or prescribe medicines. Always consult your doctor for clinical decisions."
            )

    conv = AIConversation(
        user_id=user.id,
        agent_type="patient_assistant",
        language=language,
        user_message=message,
        assistant_reply=reply,
        citations=json.dumps(citations),
        escalated_to_human=False,
    )
    db.add(conv)
    db.commit()

    return {
        "agent": "PatientAssistantAgent",
        "reply": reply,
        "citations": citations,
        "escalated_to_human": False,
        "disclaimer": "Educational information only. Does not replace a qualified doctor's advice.",
    }


def run_clinical_summary_agent(
    db: Session,
    doctor_user: User,
    patient_id: int,
) -> Dict[str, Any]:
    """
    Module 3: AI Clinical Intelligence Assistant (Doctor-facing).
    Summarises history, allergies, medications, consultations, and lab reports with citations.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise ValueError("Patient not found")

    consultations = (
        db.query(Consultation)
        .filter(Consultation.patient_id == patient.id)
        .order_by(Consultation.id.desc())
        .all()
    )
    docs = (
        db.query(MedicalDocument)
        .filter(MedicalDocument.patient_id == patient.id)
        .order_by(MedicalDocument.id.desc())
        .all()
    )

    log_ai_tool(
        db,
        doctor_user,
        "ClinicalSummaryAgent",
        "compile_patient_clinical_dossier",
        f"patient_id={patient.id}",
        f"Compiled {len(consultations)} consultations, {len(docs)} documents",
    )

    citations = [
        f"Patient Demographics & Allergies (Patient ID #{patient.id}, ABHA: {patient.abha_id or 'N/A'})",
        *[f"Consultation #{c.id} ({c.consultation_date})" for c in consultations],
        *[f"Document #{d.id}: {d.filename} ({d.report_date})" for d in docs],
    ]

    missing_info: List[str] = []
    if not patient.blood_group:
        missing_info.append("Blood group not recorded")
    if not patient.allergies:
        missing_info.append("Allergy status not explicitly documented")
    if not consultations:
        missing_info.append("No prior consultation notes on file")
    if not docs:
        missing_info.append("No laboratory or diagnostic reports uploaded")

    suggested_questions = [
        "Have there been any changes in medication adherence or side effects since the last visit?",
        "Are there any new symptoms such as dizziness, chest discomfort, or unexplained fatigue?",
        "Would you like to schedule a follow-up lab panel (e.g., HbA1c / Lipid Profile) before the next review?",
    ]

    consult_text = "\n".join(
        f"- [{c.consultation_date}] {c.chief_complaint} | Vitals: {c.vitals} | Notes: {c.clinical_notes}"
        for c in consultations
    ) or "None"

    doc_text = "\n".join(
        f"- [{d.report_date}] {d.filename} ({d.document_type}): {d.clinical_summary}"
        for d in docs
    ) or "None"

    llm_summary = generate_llm_response(
        system_instruction=(
            "You are a Clinical Decision Support (CDS) assistant for a qualified Indian doctor. "
            "Summarise the patient's history concisely in bullet points. "
            "NEVER present suggestions as confirmed diagnoses. State clearly that clinician review is required."
        ),
        prompt=(
            f"Patient: {patient.user.full_name}, DOB: {patient.date_of_birth}, Gender: {patient.gender}, "
            f"Blood Group: {patient.blood_group}, Allergies: {patient.allergies}, "
            f"Existing Meds: {patient.existing_medications}\n\n"
            f"Consultations:\n{consult_text}\n\nLab/Documents:\n{doc_text}"
        ),
    )

    summary_text = llm_summary or (
        f"Clinical Summary for {patient.user.full_name} (ABHA: {patient.abha_id or 'Unlinked'}):\n"
        f"• Allergies: {patient.allergies or 'Not recorded'} | Existing Medications: {patient.existing_medications or 'None recorded'}\n"
        f"• Recent Consultations ({len(consultations)}):\n{consult_text}\n"
        f"• Lab & Diagnostic Reports ({len(docs)}):\n{doc_text}"
    )

    return {
        "agent": "ClinicalSummaryAgent",
        "patient_id": patient.id,
        "patient_name": patient.user.full_name,
        "allergies": patient.allergies or "Not recorded",
        "existing_medications": patient.existing_medications or "None recorded",
        "summary": summary_text,
        "missing_information": missing_info,
        "suggested_follow_up_questions": suggested_questions,
        "citations": citations,
        "disclaimer": "SIMULATED DEMO CLINICAL DECISION SUPPORT: Not a confirmed medical diagnosis. A qualified doctor must review all recommendations.",
    }
