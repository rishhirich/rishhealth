from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base


class Consultation(Base):
    """Doctor consultation record for a patient visit."""

    __tablename__ = "consultations"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=True)
    consultation_date = Column(String(20), nullable=False)  # DD-MM-YYYY
    chief_complaint = Column(Text, nullable=False)
    vitals = Column(Text, nullable=True)  # e.g., BP 130/80, Pulse 76, Temp 98.6F
    clinical_notes = Column(Text, nullable=False)
    follow_up_plan = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class MedicalDocument(Base):
    """Uploaded medical report (PDF/JPG/PNG) with OCR & AI summary."""

    __tablename__ = "medical_documents"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    uploaded_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(20), nullable=False)  # pdf, jpg, png
    document_type = Column(String(100), nullable=False)  # Lab Report, Prescription, etc.
    report_date = Column(String(20), nullable=True)  # DD-MM-YYYY
    extracted_text = Column(Text, nullable=True)
    structured_measurements = Column(Text, nullable=True)  # JSON string
    clinical_summary = Column(Text, nullable=True)
    patient_explanation = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class AIConversation(Base):
    """Stores AI agent chat history with citations and escalation flags."""

    __tablename__ = "ai_conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    agent_type = Column(String(50), nullable=False)  # receptionist, patient_assistant, clinical_summary
    language = Column(String(10), default="en")
    user_message = Column(Text, nullable=False)
    assistant_reply = Column(Text, nullable=False)
    citations = Column(Text, nullable=True)  # JSON list of source references
    escalated_to_human = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class AIToolExecutionLog(Base):
    """Audit trail for every database/API tool executed by an AI agent."""

    __tablename__ = "ai_tool_execution_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    agent_name = Column(String(100), nullable=False)
    tool_name = Column(String(100), nullable=False)
    input_summary = Column(Text, nullable=True)
    output_summary = Column(Text, nullable=True)
    status = Column(String(30), default="success")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
