import re
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, log_audit, require_roles
from app.core.database import get_db
from app.models.ai import MedicalDocument
from app.models.clinical import Appointment, AppointmentStatus
from app.models.hospital import Department
from app.models.operations import Invoice, InvoiceStatus, Referral, ReferralStatus
from app.models.user import Doctor, Patient, User, UserRole
from app.services.ai_agents import log_ai_tool
from app.services.ai_provider import generate_llm_response

router = APIRouter(tags=["Referrals, Billing & Analytics"])


class ReferralCreate(BaseModel):
    patient_id: int
    target_department_id: int
    target_doctor_id: Optional[int] = None
    reason: str
    urgency: str = "routine"


class InvoiceDraftCreate(BaseModel):
    patient_id: int
    appointment_id: Optional[int] = None
    description: str
    amount_inr: int
    insurance_provider: Optional[str] = None
    policy_number: Optional[str] = None
    missing_insurance_docs: Optional[str] = None


class InvoiceStatusUpdate(BaseModel):
    status: InvoiceStatus


class AnalyticsQuery(BaseModel):
    question: str


# --- MODULE 5: REFERRAL MANAGEMENT ---

@router.get("/referrals")
def list_referrals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List referrals scoped by role."""
    query = db.query(Referral)
    if current_user.role == UserRole.PATIENT:
        pat = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not pat:
            return []
        query = query.filter(Referral.patient_id == pat.id)

    referrals = query.order_by(Referral.id.desc()).all()
    dept_map = {d.id: d.name for d in db.query(Department).all()}
    doc_map = {d.id: d.user.full_name for d in db.query(Doctor).all()}
    pat_map = {p.id: p.user.full_name for p in db.query(Patient).all()}

    return [
        {
            "id": r.id,
            "patient_id": r.patient_id,
            "patient_name": pat_map.get(r.patient_id, "Patient"),
            "referring_doctor_name": doc_map.get(r.referring_doctor_id, "Doctor"),
            "target_department_id": r.target_department_id,
            "target_department_name": dept_map.get(r.target_department_id, "Department"),
            "target_doctor_id": r.target_doctor_id,
            "target_doctor_name": doc_map.get(r.target_doctor_id) if r.target_doctor_id else "Any Available Specialist",
            "reason": r.reason,
            "urgency": r.urgency,
            "status": r.status.value,
            "doctor_approved": r.doctor_approved,
            "created_at": r.created_at,
        }
        for r in referrals
    ]


@router.post(
    "/referrals",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(UserRole.DOCTOR, UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN))],
)
def create_referral(
    payload: ReferralCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Doctor creates a specialist referral (requires doctor approval before scheduling)."""
    doc = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doc:
        doc = db.query(Doctor).first()
    if not doc:
        raise HTTPException(status_code=400, detail="No referring doctor found")

    ref = Referral(
        patient_id=payload.patient_id,
        referring_doctor_id=doc.id,
        target_department_id=payload.target_department_id,
        target_doctor_id=payload.target_doctor_id,
        reason=payload.reason,
        urgency=payload.urgency,
        status=ReferralStatus.PENDING_APPROVAL,
        doctor_approved=False,
    )
    db.add(ref)
    db.commit()
    db.refresh(ref)
    log_audit(db, current_user, "CREATE_REFERRAL", "Referral", str(ref.id), payload.reason)
    return {"id": ref.id, "status": ref.status.value, "doctor_approved": ref.doctor_approved}


@router.patch(
    "/referrals/{referral_id}/approve",
    dependencies=[Depends(require_roles(UserRole.DOCTOR, UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN))],
)
def approve_referral(
    referral_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Doctor approves a pending specialist referral."""
    ref = db.query(Referral).filter(Referral.id == referral_id).first()
    if not ref:
        raise HTTPException(status_code=404, detail="Referral not found")
    ref.doctor_approved = True
    ref.status = ReferralStatus.APPROVED
    db.commit()
    log_audit(db, current_user, "APPROVE_REFERRAL", "Referral", str(ref.id), "Doctor approved specialist referral")
    return {"id": ref.id, "status": ref.status.value, "doctor_approved": True}


# --- MODULE 7: BILLING & INSURANCE ASSISTANT ---

@router.get("/invoices")
def list_invoices(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List INR invoices & insurance status (patients see ONLY their own)."""
    query = db.query(Invoice)
    if current_user.role == UserRole.PATIENT:
        pat = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not pat:
            return []
        query = query.filter(Invoice.patient_id == pat.id)

    invoices = query.order_by(Invoice.id.desc()).all()
    pat_map = {p.id: p.user.full_name for p in db.query(Patient).all()}
    return [
        {
            "id": inv.id,
            "patient_id": inv.patient_id,
            "patient_name": pat_map.get(inv.patient_id, "Patient"),
            "description": inv.description,
            "amount_inr": inv.amount_inr,
            "status": inv.status.value,
            "insurance_provider": inv.insurance_provider,
            "policy_number": inv.policy_number,
            "insurance_verified": inv.insurance_verified,
            "insurance_note": (
                "Verified via insurer"
                if inv.insurance_verified
                else "Unverified (No live insurer integration — requires manual TPA/insurer check)"
            ),
            "missing_insurance_docs": inv.missing_insurance_docs,
            "created_at": inv.created_at,
        }
        for inv in invoices
    ]


@router.post(
    "/invoices/draft",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(UserRole.BILLING_STAFF, UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN))],
)
def create_draft_invoice(
    payload: InvoiceDraftCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a draft INR invoice (never auto-claims insurance is verified)."""
    inv = Invoice(
        patient_id=payload.patient_id,
        appointment_id=payload.appointment_id,
        description=payload.description,
        amount_inr=payload.amount_inr,
        status=InvoiceStatus.DRAFT,
        insurance_provider=payload.insurance_provider,
        policy_number=payload.policy_number,
        insurance_verified=False,
        missing_insurance_docs=payload.missing_insurance_docs,
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    log_audit(db, current_user, "CREATE_DRAFT_INVOICE", "Invoice", str(inv.id), f"₹{inv.amount_inr}")
    return {"id": inv.id, "status": inv.status.value, "amount_inr": inv.amount_inr}


@router.patch(
    "/invoices/{invoice_id}/status",
    dependencies=[Depends(require_roles(UserRole.BILLING_STAFF, UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN))],
)
def update_invoice_status(
    invoice_id: int,
    payload: InvoiceStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update invoice payment status (human billing staff approval)."""
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    inv.status = payload.status
    db.commit()
    log_audit(db, current_user, "UPDATE_INVOICE_STATUS", "Invoice", str(inv.id), f"Status -> {inv.status.value}")
    return {"id": inv.id, "status": inv.status.value}


# --- MODULE 6 & 8: HOSPITAL OPERATIONS DASHBOARD & ANALYTICS AGENT ---

@router.get(
    "/operations/metrics",
    dependencies=[Depends(require_roles(UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST, UserRole.BILLING_STAFF))],
)
def get_operations_metrics(db: Session = Depends(get_db)):
    """Compute live hospital operational KPIs and chart data from the database."""
    total_patients = db.query(Patient).count()
    total_appts = db.query(Appointment).count()
    scheduled_appts = db.query(Appointment).filter(Appointment.status == AppointmentStatus.SCHEDULED).count()
    completed_appts = db.query(Appointment).filter(Appointment.status == AppointmentStatus.COMPLETED).count()
    cancelled_appts = db.query(Appointment).filter(Appointment.status == AppointmentStatus.CANCELLED).count()
    available_doctors = db.query(Doctor).filter(Doctor.is_available == True).count()  # noqa: E712
    total_doctors = db.query(Doctor).count()
    pending_referrals = db.query(Referral).filter(Referral.status == ReferralStatus.PENDING_APPROVAL).count()
    total_documents = db.query(MedicalDocument).count()
    pending_invoices_inr = (
        db.query(func.coalesce(func.sum(Invoice.amount_inr), 0))
        .filter(Invoice.status != InvoiceStatus.PAID)
        .scalar()
    )

    completion_rate = round((completed_appts / total_appts) * 100, 1) if total_appts else 0.0

    # Department-wise appointment volume
    depts = db.query(Department).all()
    dept_volume = []
    for d in depts:
        count = db.query(Appointment).filter(Appointment.department_id == d.id).count()
        dept_volume.append({"department": d.name, "appointments": count})

    # Doctor workload
    doctors = db.query(Doctor).all()
    doctor_workload = [
        {
            "doctor": doc.user.full_name,
            "appointments": db.query(Appointment).filter(Appointment.doctor_id == doc.id).count(),
            "available": doc.is_available,
        }
        for doc in doctors
    ]

    return {
        "total_patients": total_patients,
        "total_appointments": total_appts,
        "scheduled_appointments": scheduled_appts,
        "completed_appointments": completed_appts,
        "cancelled_appointments": cancelled_appts,
        "completion_rate_pct": completion_rate,
        "available_doctors": available_doctors,
        "total_doctors": total_doctors,
        "pending_referrals": pending_referrals,
        "total_documents": total_documents,
        "pending_billing_inr": pending_invoices_inr,
        "estimated_avg_wait_mins": 14,
        "department_volume": dept_volume,
        "doctor_workload": doctor_workload,
    }


@router.post(
    "/ai/analytics",
    dependencies=[Depends(require_roles(UserRole.HOSPITAL_ADMIN, UserRole.SUPER_ADMIN, UserRole.DOCTOR))],
)
def query_hospital_analytics(
    payload: AnalyticsQuery,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Module 8: Natural-language Hospital Analytics Agent backed by live DB metrics."""
    metrics = get_operations_metrics(db)
    log_ai_tool(
        db,
        current_user,
        "HospitalAnalyticsAgent",
        "query_operations_metrics",
        payload.question,
        f"Queried live metrics: {metrics['total_appointments']} appts, {metrics['total_patients']} patients",
    )

    q = payload.question.lower()
    dept_sorted = sorted(metrics["department_volume"], key=lambda x: x["appointments"], reverse=True)
    doc_sorted = sorted(metrics["doctor_workload"], key=lambda x: x["appointments"], reverse=True)

    llm_answer = generate_llm_response(
        system_instruction=(
            "You are the RishHealth Hospital Analytics Agent. Answer the administrator's question "
            "using ONLY the verified JSON database metrics provided. Cite the exact numbers."
        ),
        prompt=f"Live DB Metrics:\n{metrics}\n\nQuestion: {payload.question}",
    )

    if llm_answer:
        answer = llm_answer
    elif "department" in q or "highest" in q or "most" in q:
        top = dept_sorted[0] if dept_sorted else {"department": "N/A", "appointments": 0}
        answer = (
            f"**{top['department']}** currently has the highest patient volume with "
            f"**{top['appointments']}** appointment(s) recorded in the database."
        )
    elif "cancel" in q:
        answer = (
            f"There are **{metrics['cancelled_appointments']}** cancelled appointment(s) out of "
            f"**{metrics['total_appointments']}** total appointments "
            f"(Completion rate: **{metrics['completion_rate_pct']}%**)."
        )
    elif "doctor" in q or "workload" in q:
        top_doc = doc_sorted[0] if doc_sorted else {"doctor": "N/A", "appointments": 0}
        answer = (
            f"**{top_doc['doctor']}** has the highest appointment workload with "
            f"**{top_doc['appointments']}** appointment(s). Currently {metrics['available_doctors']} of "
            f"{metrics['total_doctors']} doctors are available."
        )
    else:
        answer = (
            f"Live Hospital Summary: **{metrics['total_patients']}** registered patients, "
            f"**{metrics['total_appointments']}** total appointments "
            f"({metrics['scheduled_appointments']} scheduled, {metrics['completed_appointments']} completed, "
            f"{metrics['cancelled_appointments']} cancelled), **{metrics['pending_referrals']}** pending referrals, "
            f"and **₹{metrics['pending_billing_inr']}** in pending/draft billing."
        )

    return {
        "agent": "HospitalAnalyticsAgent",
        "question": payload.question,
        "answer": answer,
        "underlying_figures": {
            "total_appointments": metrics["total_appointments"],
            "cancelled_appointments": metrics["cancelled_appointments"],
            "completion_rate_pct": metrics["completion_rate_pct"],
            "department_volume": dept_sorted,
            "doctor_workload": doc_sorted,
        },
    }


class AbhaVerifyRequest(BaseModel):
    abha_id: str


@router.post("/abdm/verify-abha")
def mock_verify_abha(
    payload: AbhaVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mock ABDM/ABHA ID format validation.
    Does NOT connect to live NHA/ABDM servers.
    """
    cleaned = payload.abha_id.strip()
    is_valid_format = bool(re.match(r"^\d{2}-\d{4}-\d{4}-\d{4}$", cleaned))
    log_audit(
        db,
        current_user,
        "MOCK_ABHA_CHECK",
        "ABDM",
        cleaned,
        f"Format valid: {is_valid_format}",
    )
    return {
        "abha_id": cleaned,
        "format_valid": is_valid_format,
        "live_abdm_connected": False,
        "status": "mock_format_verified" if is_valid_format else "invalid_format",
        "message": (
            "ABHA format (XX-XXXX-XXXX-XXXX) is valid. Live NHA/ABDM sandbox credentials are required for official verification."
            if is_valid_format
            else "Invalid ABHA format. Expected 14 digits as XX-XXXX-XXXX-XXXX."
        ),
    }
