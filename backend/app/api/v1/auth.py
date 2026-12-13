from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, log_audit
from app.core.database import get_db
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.hospital import Hospital
from app.models.user import Patient, User, UserRole
from app.schemas.schemas import PatientRegisterRequest, Token, UserOut

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=Token)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """Authenticate a user with email & password and return a JWT token."""
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")

    token = create_access_token(data={"sub": str(user.id), "role": user.role.value})
    log_audit(db, user, "LOGIN", "User", str(user.id), f"Role: {user.role.value}")
    return Token(
        access_token=token,
        role=user.role,
        full_name=user.full_name,
        user_id=user.id,
    )


@router.post("/register-patient", response_model=Token, status_code=status.HTTP_201_CREATED)
def register_patient(payload: PatientRegisterRequest, db: Session = Depends(get_db)):
    """Self-register a new patient with DPDP Act consent."""
    if not payload.dpdp_consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="DPDP Act consent is required to register as a patient.",
        )

    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )

    hospital = db.query(Hospital).first()
    if not hospital:
        raise HTTPException(status_code=500, detail="No hospital configured.")

    user = User(
        email=payload.email,
        full_name=payload.full_name,
        phone=payload.phone,
        hashed_password=get_password_hash(payload.password),
        role=UserRole.PATIENT,
        hospital_id=hospital.id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    patient = Patient(
        user_id=user.id,
        hospital_id=hospital.id,
        abha_id=payload.abha_id,
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        blood_group=payload.blood_group,
        preferred_language=payload.preferred_language,
        dpdp_consent_given=True,
        dpdp_consent_timestamp=datetime.now(timezone.utc),
    )
    db.add(patient)
    db.commit()

    log_audit(db, user, "REGISTER_PATIENT", "Patient", str(patient.id), "Self-registration with DPDP consent")
    token = create_access_token(data={"sub": str(user.id), "role": user.role.value})
    return Token(
        access_token=token,
        role=user.role,
        full_name=user.full_name,
        user_id=user.id,
    )


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return current_user
