from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base


class Hospital(Base):
    """Represents a hospital or clinic organisation on RishHealth."""

    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=False)
    abdm_facility_id = Column(String(100), nullable=True)  # Mock ABDM HFR ID
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    departments = relationship("Department", back_populates="hospital", cascade="all, delete-orphan")


class Department(Base):
    """Represents a medical department within a hospital."""

    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    name = Column(String(150), nullable=False)
    name_hi = Column(String(150), nullable=True)  # Hindi translation
    description = Column(Text, nullable=True)
    consultation_fee_inr = Column(Integer, default=500)

    hospital = relationship("Hospital", back_populates="departments")
    doctors = relationship("Doctor", back_populates="department")
