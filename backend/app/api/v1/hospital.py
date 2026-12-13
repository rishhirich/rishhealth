from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, log_audit, require_roles
from app.core.database import get_db
from app.models.clinical import Appointment, AuditLog
from app.models.hospital import Department
from app.models.user import Doctor, Patient, User, UserRole
from app.schemas.schemas import (
    AppointmentCreate,
    AppointmentOut,
    AppointmentStatusUpdate,
    AuditLogOut,
    DepartmentOut,
    DoctorOut,
    PatientOut,
)

router = APIRouter(tags=["Hospital Operations"])


@router.get("/departments", response_model=List[DepartmentOut])
def list_departments(db: Session = Depends(get_db)):
    """Publicly list hospital departments and consultation fees."""
    return db.query(Department).all()


@router.get("/doctors", response_model=List[DoctorOut])
def list_doctors(db: Session = Depends(get_db)):
    """List all doctors with their department and availability."""
    doctors = db.query(Doctor).all()
    return [
        DoctorOut(
            id=d.id,
            user_id=d.user_id,
            department_id=d.department_id,
            full_name=d.user.full_name,
            department_name=d.department.name,
            specialization=d.specialization,
            qualification=d.qualification,
            registration_number=d.registration_number,
            consultation_fee_inr=d.consultation_fee_inr,
            is_available=d.is_available,
        )
        for d in doctors
    ]


@router.get("/patients", response_model=List[PatientOut])
def list_patients(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List patients. Patients can ONLY view their own record."""
    if current_user.role == UserRole.PATIENT:
        patients = db.query(Patient).filter(Patient.user_id == current_user.id).all()
    elif current_user.role in (
        UserRole.SUPER_ADMIN,
        UserRole.HOSPITAL_ADMIN,
        UserRole.DOCTOR,
        UserRole.RECEPTIONIST,
        UserRole.BILLING_STAFF,
    ):
        patients = db.query(Patient).all()
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    return [
        PatientOut(
            id=p.id,
            user_id=p.user_id,
            full_name=p.user.full_name,
            email=p.user.email,
            phone=p.user.phone,
            abha_id=p.abha_id,
            date_of_birth=p.date_of_birth,
            gender=p.gender,
            blood_group=p.blood_group,
            allergies=p.allergies,
            existing_medications=p.existing_medications,
            preferred_language=p.preferred_language,
            dpdp_consent_given=p.dpdp_consent_given,
        )
        for p in patients
    ]


@router.get("/appointments", response_model=List[AppointmentOut])
def list_appointments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List appointments scoped by user role."""
    query = db.query(Appointment)
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            return []
        query = query.filter(Appointment.patient_id == patient.id)
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor:
            return []
        query = query.filter(Appointment.doctor_id == doctor.id)

    appointments = query.order_by(Appointment.id.desc()).all()
    dept_map = {d.id: d.name for d in db.query(Department).all()}

    return [
        AppointmentOut(
            id=a.id,
            patient_id=a.patient_id,
            patient_name=a.patient.user.full_name,
            doctor_id=a.doctor_id,
            doctor_name=a.doctor.user.full_name,
            department_id=a.department_id,
            department_name=dept_map.get(a.department_id, "General"),
            appointment_date=a.appointment_date,
            appointment_time=a.appointment_time,
            status=a.status,
            reason=a.reason,
            notes=a.notes,
            created_at=a.created_at,
        )
        for a in appointments
    ]


@router.post("/appointments", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def create_appointment(
    payload: AppointmentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Book a new appointment. Patients can only book for themselves."""
    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            raise HTTPException(status_code=404, detail="Patient profile not found")
        target_patient_id = patient.id
    else:
        if not payload.patient_id:
            raise HTTPException(status_code=400, detail="patient_id is required")
        patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        target_patient_id = patient.id

    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    department = db.query(Department).filter(Department.id == payload.department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")

    appt = Appointment(
        patient_id=target_patient_id,
        doctor_id=doctor.id,
        department_id=department.id,
        appointment_date=payload.appointment_date,
        appointment_time=payload.appointment_time,
        reason=payload.reason,
    )
    db.add(appt)
    db.commit()
    db.refresh(appt)

    log_audit(
        db,
        current_user,
        "CREATE_APPOINTMENT",
        "Appointment",
        str(appt.id),
        f"Doctor: {doctor.user.full_name} on {appt.appointment_date} {appt.appointment_time}",
    )

    return AppointmentOut(
        id=appt.id,
        patient_id=appt.patient_id,
        patient_name=patient.user.full_name,
        doctor_id=appt.doctor_id,
        doctor_name=doctor.user.full_name,
        department_id=appt.department_id,
        department_name=department.name,
        appointment_date=appt.appointment_date,
        appointment_time=appt.appointment_time,
        status=appt.status,
        reason=appt.reason,
        notes=appt.notes,
        created_at=appt.created_at,
    )


@router.patch("/appointments/{appointment_id}/status", response_model=AppointmentOut)
def update_appointment_status(
    appointment_id: int,
    payload: AppointmentStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update appointment status (completed, cancelled, rescheduled)."""
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")

    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient or appt.patient_id != patient.id:
            raise HTTPException(status_code=403, detail="Cannot modify another patient's appointment")

    appt.status = payload.status
    if payload.notes is not None:
        appt.notes = payload.notes
    db.commit()
    db.refresh(appt)

    log_audit(
        db,
        current_user,
        "UPDATE_APPOINTMENT_STATUS",
        "Appointment",
        str(appt.id),
        f"New status: {appt.status.value}",
    )

    dept = db.query(Department).filter(Department.id == appt.department_id).first()
    return AppointmentOut(
        id=appt.id,
        patient_id=appt.patient_id,
        patient_name=appt.patient.user.full_name,
        doctor_id=appt.doctor_id,
        doctor_name=appt.doctor.user.full_name,
        department_id=appt.department_id,
        department_name=dept.name if dept else "General",
        appointment_date=appt.appointment_date,
        appointment_time=appt.appointment_time,
        status=appt.status,
        reason=appt.reason,
        notes=appt.notes,
        created_at=appt.created_at,
    )


@router.get(
    "/audit-logs",
    response_model=List[AuditLogOut],
    dependencies=[Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.HOSPITAL_ADMIN))],
)
def list_audit_logs(db: Session = Depends(get_db)):
    """View immutable audit logs (Super Admin & Hospital Admin only)."""
    return db.query(AuditLog).order_by(AuditLog.id.desc()).limit(100).all()
