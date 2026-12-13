from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr

from app.models.clinical import AppointmentStatus
from app.models.user import UserRole


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    full_name: str
    user_id: int


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role: UserRole
    hospital_id: Optional[int] = None
    is_active: bool

    model_config = {"from_attributes": True}


class PatientRegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: str  # e.g. +91-9876543210
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    abha_id: Optional[str] = None
    preferred_language: str = "en"
    dpdp_consent_given: bool = True


class DepartmentOut(BaseModel):
    id: int
    hospital_id: int
    name: str
    name_hi: Optional[str] = None
    description: Optional[str] = None
    consultation_fee_inr: int

    model_config = {"from_attributes": True}


class DoctorOut(BaseModel):
    id: int
    user_id: int
    department_id: int
    full_name: str
    department_name: str
    specialization: str
    qualification: str
    registration_number: str
    consultation_fee_inr: int
    is_available: bool


class PatientOut(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    abha_id: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[str] = None
    existing_medications: Optional[str] = None
    preferred_language: str
    dpdp_consent_given: bool


class AppointmentCreate(BaseModel):
    patient_id: Optional[int] = None  # Optional when patient books for themselves
    doctor_id: int
    department_id: int
    appointment_date: str  # DD-MM-YYYY
    appointment_time: str  # e.g. 10:30 AM
    reason: Optional[str] = None


class AppointmentStatusUpdate(BaseModel):
    status: AppointmentStatus
    notes: Optional[str] = None


class AppointmentOut(BaseModel):
    id: int
    patient_id: int
    patient_name: str
    doctor_id: int
    doctor_name: str
    department_id: int
    department_name: str
    appointment_date: str
    appointment_time: str
    status: AppointmentStatus
    reason: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime


class AuditLogOut(BaseModel):
    id: int
    user_email: Optional[str] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
