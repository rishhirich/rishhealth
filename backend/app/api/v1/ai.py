from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, log_audit, require_roles
from app.core.database import get_db
from app.models.ai import AIToolExecutionLog, MedicalDocument
from app.models.user import Patient, User, UserRole
from app.services.ai_agents import (
    log_ai_tool,
    run_clinical_summary_agent,
    run_patient_assistant_agent,
    run_receptionist_agent,
)
from app.services.ai_provider import is_gemini_configured
from app.services.document_ocr import analyse_medical_document, extract_text_from_file

router = APIRouter(tags=["AI Agents & Medical Documents"])


class ChatRequest(BaseModel):
    message: str
    language: str = "en"  # 'en' or 'hi'


@router.get("/ai/status")
def ai_status():
    """Return whether live Gemini API is configured or local demo mode is active."""
    return {
        "gemini_configured": is_gemini_configured(),
        "mode": "gemini_live" if is_gemini_configured() else "local_demo_fallback",
    }


@router.post("/ai/receptionist")
def chat_receptionist(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Module 1: AI Hospital Receptionist (English & Hindi)."""
    return run_receptionist_agent(db, current_user, payload.message, payload.language)


@router.post("/ai/patient-assistant")
def chat_patient_assistant(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Module 2: AI Patient Assistant (strictly scoped to current patient)."""
    return run_patient_assistant_agent(db, current_user, payload.message, payload.language)


@router.get(
    "/ai/clinical-summary/{patient_id}",
    dependencies=[Depends(require_roles(UserRole.DOCTOR, UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN))],
)
def get_clinical_summary(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Module 3: Doctor-facing AI Clinical Intelligence Assistant."""
    try:
        result = run_clinical_summary_agent(db, current_user, patient_id)
        log_audit(db, current_user, "AI_CLINICAL_SUMMARY", "Patient", str(patient_id), "Generated CDS summary")
        return result
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/documents/upload", status_code=status.HTTP_201_CREATED)
async def upload_medical_document(
    file: UploadFile = File(...),
    patient_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Module 4: Upload a PDF, JPG, or PNG medical document, extract text via OCR,
    classify it, and generate clinical + patient-friendly summaries.
    """
    filename = file.filename or "document.pdf"
    lower = filename.lower()
    if not lower.endswith((".pdf", ".jpg", ".jpeg", ".png")):
        raise HTTPException(status_code=400, detail="Only PDF, JPG, and PNG files are supported.")

    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            raise HTTPException(status_code=404, detail="Patient profile not found")
        target_patient_id = patient.id
    else:
        if not patient_id:
            # Default to first patient if staff uploads without specifying
            first_pat = db.query(Patient).first()
            if not first_pat:
                raise HTTPException(status_code=400, detail="patient_id is required")
            target_patient_id = first_pat.id
        else:
            patient = db.query(Patient).filter(Patient.id == patient_id).first()
            if not patient:
                raise HTTPException(status_code=404, detail="Patient not found")
            target_patient_id = patient.id

    content = await file.read()
    extracted_text, method = extract_text_from_file(filename, content)
    analysis = analyse_medical_document(filename, extracted_text)

    file_ext = lower.rsplit(".", 1)[-1]
    doc = MedicalDocument(
        patient_id=target_patient_id,
        uploaded_by_user_id=current_user.id,
        filename=filename,
        file_type=file_ext,
        document_type=analysis["document_type"],
        report_date=analysis["report_date"],
        extracted_text=extracted_text,
        structured_measurements=analysis["structured_measurements"],
        clinical_summary=analysis["clinical_summary"],
        patient_explanation=analysis["patient_explanation"],
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    log_ai_tool(
        db,
        current_user,
        "MedicalDocumentAgent",
        f"ocr_and_summarise ({method})",
        f"file={filename}, patient_id={target_patient_id}",
        f"Classified as {doc.document_type} ({doc.report_date})",
    )
    log_audit(db, current_user, "UPLOAD_DOCUMENT", "MedicalDocument", str(doc.id), f"File: {filename}")

    return {
        "id": doc.id,
        "patient_id": doc.patient_id,
        "filename": doc.filename,
        "document_type": doc.document_type,
        "report_date": doc.report_date,
        "extraction_method": method,
        "structured_measurements": doc.structured_measurements,
        "clinical_summary": doc.clinical_summary,
        "patient_explanation": doc.patient_explanation,
    }


@router.get("/documents")
def list_medical_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List medical documents (patients see ONLY their own)."""
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            return []
        docs = db.query(MedicalDocument).filter(MedicalDocument.patient_id == patient.id).order_by(MedicalDocument.id.desc()).all()
    else:
        docs = db.query(MedicalDocument).order_by(MedicalDocument.id.desc()).all()

    return [
        {
            "id": d.id,
            "patient_id": d.patient_id,
            "filename": d.filename,
            "file_type": d.file_type,
            "document_type": d.document_type,
            "report_date": d.report_date,
            "structured_measurements": d.structured_measurements,
            "clinical_summary": d.clinical_summary,
            "patient_explanation": d.patient_explanation,
            "created_at": d.created_at,
        }
        for d in docs
    ]


@router.get(
    "/ai/tool-logs",
    dependencies=[Depends(require_roles(UserRole.DOCTOR, UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN))],
)
def list_ai_tool_logs(db: Session = Depends(get_db)):
    """View AI agent tool execution logs."""
    logs = db.query(AIToolExecutionLog).order_by(AIToolExecutionLog.id.desc()).limit(50).all()
    return [
        {
            "id": l.id,
            "agent_name": l.agent_name,
            "tool_name": l.tool_name,
            "input_summary": l.input_summary,
            "output_summary": l.output_summary,
            "status": l.status,
            "created_at": l.created_at,
        }
        for l in logs
    ]
