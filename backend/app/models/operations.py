import enum
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Enum, ForeignKey, Integer, String, Text

from app.core.database import Base


class ReferralStatus(str, enum.Enum):
    """Lifecycle status of a specialist referral."""

    PENDING_APPROVAL = "pending_approval"
    APPROVED = "approved"
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    DECLINED = "declined"


class Referral(Base):
    """Specialist referral created by a physician and approved before scheduling."""

    __tablename__ = "referrals"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    referring_doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    target_department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    target_doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=True)
    reason = Column(Text, nullable=False)
    urgency = Column(String(30), default="routine")  # routine, priority, urgent
    status = Column(Enum(ReferralStatus), default=ReferralStatus.PENDING_APPROVAL, nullable=False)
    doctor_approved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class InvoiceStatus(str, enum.Enum):
    """Lifecycle status of an Indian Rupee (INR) hospital invoice."""

    DRAFT = "draft"
    PENDING_PAYMENT = "pending_payment"
    PAID = "paid"


class Invoice(Base):
    """Hospital billing & insurance claim record (INR)."""

    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=True)
    description = Column(String(255), nullable=False)
    amount_inr = Column(Integer, nullable=False)
    status = Column(Enum(InvoiceStatus), default=InvoiceStatus.DRAFT, nullable=False)
    insurance_provider = Column(String(150), nullable=True)
    policy_number = Column(String(100), nullable=True)
    insurance_verified = Column(Boolean, default=False)  # Always False until authorised insurer check
    missing_insurance_docs = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
