from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.core.security import get_password_hash
from app.models.clinical import Appointment, AppointmentStatus, AuditLog
from app.models.ai import Consultation, MedicalDocument
from app.models.operations import Invoice, InvoiceStatus, Referral, ReferralStatus
from app.models.hospital import Department, Hospital
from app.models.user import Doctor, Patient, User, UserRole


def seed_database(db: Session) -> None:
    """Populate the database with realistic Indian synthetic demo data if empty."""
    if db.query(Hospital).first():
        return

    hospital = Hospital(
        name="RishHealth Multispeciality Hospital",
        city="Bengaluru",
        state="Karnataka",
        phone="+91-80-4123-4567",
        abdm_facility_id="IN2910000001 (Mock ABDM HFR)",
    )
    db.add(hospital)
    db.commit()
    db.refresh(hospital)

    departments_data = [
        ("General Medicine", "सामान्य चिकित्सा", "Primary care, fever, diabetes, and hypertension management.", 500),
        ("Cardiology", "हृदय रोग विभाग", "Heart health, ECG, echocardiography, and cardiac consultations.", 900),
        ("Orthopaedics", "हड्डी रोग विभाग", "Bone, joint, spine, and sports injury care.", 750),
        ("Paediatrics", "बाल रोग विभाग", "Child healthcare, vaccinations, and growth monitoring.", 600),
        ("Gynaecology", "स्त्री रोग विभाग", "Women's health, maternity, and prenatal care.", 700),
    ]
    depts = {}
    for name, name_hi, desc, fee in departments_data:
        dept = Department(
            hospital_id=hospital.id,
            name=name,
            name_hi=name_hi,
            description=desc,
            consultation_fee_inr=fee,
        )
        db.add(dept)
        db.commit()
        db.refresh(dept)
        depts[name] = dept

    demo_pw = get_password_hash("RishHealth@2026")

    # 1. Super Admin
    super_admin = User(
        email="superadmin@rishhealth.in",
        full_name="Vikramaditya Rao",
        phone="+91-98450-11111",
        hashed_password=demo_pw,
        role=UserRole.SUPER_ADMIN,
        hospital_id=hospital.id,
    )
    # 2. Hospital Admin
    hosp_admin = User(
        email="admin@rishhealth.in",
        full_name="Meera Nair",
        phone="+91-98450-22222",
        hashed_password=demo_pw,
        role=UserRole.HOSPITAL_ADMIN,
        hospital_id=hospital.id,
    )
    # 3. Receptionist
    receptionist = User(
        email="reception@rishhealth.in",
        full_name="Priya Sharma",
        phone="+91-98450-33333",
        hashed_password=demo_pw,
        role=UserRole.RECEPTIONIST,
        hospital_id=hospital.id,
    )
    # 4. Billing Staff
    billing = User(
        email="billing@rishhealth.in",
        full_name="Suresh Kulkarni",
        phone="+91-98450-44444",
        hashed_password=demo_pw,
        role=UserRole.BILLING_STAFF,
        hospital_id=hospital.id,
    )
    db.add_all([super_admin, hosp_admin, receptionist, billing])
    db.commit()

    # 5. Doctors
    doc1_user = User(
        email="dr.ananya@rishhealth.in",
        full_name="Dr. Ananya Deshmukh",
        phone="+91-98450-55555",
        hashed_password=demo_pw,
        role=UserRole.DOCTOR,
        hospital_id=hospital.id,
    )
    doc2_user = User(
        email="dr.arjun@rishhealth.in",
        full_name="Dr. Arjun Menon",
        phone="+91-98450-66666",
        hashed_password=demo_pw,
        role=UserRole.DOCTOR,
        hospital_id=hospital.id,
    )
    doc3_user = User(
        email="dr.kavita@rishhealth.in",
        full_name="Dr. Kavita Iyer",
        phone="+91-98450-77777",
        hashed_password=demo_pw,
        role=UserRole.DOCTOR,
        hospital_id=hospital.id,
    )
    db.add_all([doc1_user, doc2_user, doc3_user])
    db.commit()

    doc1 = Doctor(
        user_id=doc1_user.id,
        department_id=depts["General Medicine"].id,
        specialization="Internal Medicine & Diabetology",
        qualification="MBBS, MD (General Medicine)",
        registration_number="KMC-45821",
        consultation_fee_inr=500,
        is_available=True,
    )
    doc2 = Doctor(
        user_id=doc2_user.id,
        department_id=depts["Cardiology"].id,
        specialization="Interventional Cardiology",
        qualification="MBBS, MD, DM (Cardiology)",
        registration_number="KMC-39104",
        consultation_fee_inr=900,
        is_available=True,
    )
    doc3 = Doctor(
        user_id=doc3_user.id,
        department_id=depts["Paediatrics"].id,
        specialization="Paediatrics & Neonatology",
        qualification="MBBS, MD (Paediatrics)",
        registration_number="KMC-51209",
        consultation_fee_inr=600,
        is_available=True,
    )
    db.add_all([doc1, doc2, doc3])
    db.commit()

    # 6. Patients
    pat1_user = User(
        email="rahul.verma@example.in",
        full_name="Rahul Verma",
        phone="+91-99001-12345",
        hashed_password=demo_pw,
        role=UserRole.PATIENT,
        hospital_id=hospital.id,
    )
    pat2_user = User(
        email="lakshmi.iyer@example.in",
        full_name="Lakshmi Narayanan",
        phone="+91-99002-67890",
        hashed_password=demo_pw,
        role=UserRole.PATIENT,
        hospital_id=hospital.id,
    )
    db.add_all([pat1_user, pat2_user])
    db.commit()

    pat1 = Patient(
        user_id=pat1_user.id,
        hospital_id=hospital.id,
        abha_id="91-4821-7734-1092",
        date_of_birth="14-08-1988",
        gender="Male",
        blood_group="B+",
        allergies="Penicillin",
        existing_medications="Metformin 500mg",
        preferred_language="en",
        dpdp_consent_given=True,
        dpdp_consent_timestamp=datetime.now(timezone.utc),
    )
    pat2 = Patient(
        user_id=pat2_user.id,
        hospital_id=hospital.id,
        abha_id="91-7712-3309-8841",
        date_of_birth="22-03-1962",
        gender="Female",
        blood_group="O+",
        allergies="None reported",
        existing_medications="Amlodipine 5mg, Atorvastatin 10mg",
        preferred_language="hi",
        dpdp_consent_given=True,
        dpdp_consent_timestamp=datetime.now(timezone.utc),
    )
    db.add_all([pat1, pat2])
    db.commit()

    # Sample Appointments
    appts = [
        Appointment(
            patient_id=pat1.id,
            doctor_id=doc1.id,
            department_id=depts["General Medicine"].id,
            appointment_date="14-12-2026",
            appointment_time="10:30 AM",
            status=AppointmentStatus.SCHEDULED,
            reason="Quarterly diabetes follow-up & HbA1c review",
        ),
        Appointment(
            patient_id=pat2.id,
            doctor_id=doc2.id,
            department_id=depts["Cardiology"].id,
            appointment_date="14-12-2026",
            appointment_time="11:15 AM",
            status=AppointmentStatus.SCHEDULED,
            reason="Blood pressure check & ECG review",
        ),
        Appointment(
            patient_id=pat1.id,
            doctor_id=doc2.id,
            department_id=depts["Cardiology"].id,
            appointment_date="10-12-2026",
            appointment_time="04:00 PM",
            status=AppointmentStatus.COMPLETED,
            reason="Routine cardiac screening",
            notes="Vitals stable. Continue current lifestyle.",
        ),
    ]
    db.add_all(appts)
    db.commit()

    db.add(
        AuditLog(
            user_email="system@rishhealth.in",
            action="SEED_DATABASE",
            resource_type="Hospital",
            resource_id=str(hospital.id),
            details="Initialised RishHealth demo data (synthetic Indian hospital records).",
        )
    )
    db.commit()


def seed_phase2_data(db: Session) -> None:
    """Seed synthetic consultations and medical documents if none exist."""
    if db.query(Consultation).first():
        return

    pat1 = db.query(Patient).first()
    doc1 = db.query(Doctor).first()
    if not pat1 or not doc1:
        return

    c1 = Consultation(
        patient_id=pat1.id,
        doctor_id=doc1.id,
        consultation_date="10-12-2026",
        chief_complaint="Quarterly Type 2 Diabetes & blood pressure follow-up",
        vitals="BP 132/82 mmHg, Pulse 76 bpm, Weight 74 kg, SpO2 99%",
        clinical_notes="Patient reports good adherence to Metformin 500mg OD. No hypoglycaemic episodes. Advised 30 mins brisk walking daily and repeat HbA1c.",
        follow_up_plan="Review HbA1c and fasting lipid profile in 3 months.",
    )
    d1 = MedicalDocument(
        patient_id=pat1.id,
        uploaded_by_user_id=pat1.user_id,
        filename="rahul_hba1c_lab_dec2026.pdf",
        file_type="pdf",
        document_type="Lab Report",
        report_date="08-12-2026",
        extracted_text="RishHealth Diagnostics Bengaluru | Patient: Rahul Verma | Test: HbA1c = 6.9% (Target < 7.0%), Fasting Blood Glucose = 118 mg/dL, Total Cholesterol = 192 mg/dL.",
        structured_measurements='{"HbA1c": "6.9%", "Fasting_Glucose": "118 mg/dL", "Total_Cholesterol": "192 mg/dL"}',
        clinical_summary="HbA1c is 6.9% (near optimal glycaemic control). Fasting glucose mildly elevated at 118 mg/dL.",
        patient_explanation="Your 3-month average blood sugar (HbA1c) is 6.9%, which is well controlled. Your fasting sugar is slightly above normal at 118 mg/dL. Please share this with your doctor at your next visit.",
    )
    db.add_all([c1, d1])
    db.commit()


def seed_phase3_data(db: Session) -> None:
    """Seed synthetic specialist referrals and INR invoices if none exist."""
    if db.query(Referral).first():
        return

    pat1 = db.query(Patient).first()
    doc1 = db.query(Doctor).first()
    cardio_dept = db.query(Department).filter(Department.name == "Cardiology").first()
    cardio_doc = (
        db.query(Doctor).filter(Doctor.department_id == cardio_dept.id).first()
        if cardio_dept
        else None
    )
    if not pat1 or not doc1 or not cardio_dept:
        return

    ref1 = Referral(
        patient_id=pat1.id,
        referring_doctor_id=doc1.id,
        target_department_id=cardio_dept.id,
        target_doctor_id=cardio_doc.id if cardio_doc else None,
        reason="Baseline ECG & lipid risk evaluation for Type 2 Diabetes patient",
        urgency="routine",
        status=ReferralStatus.PENDING_APPROVAL,
        doctor_approved=False,
    )
    inv1 = Invoice(
        patient_id=pat1.id,
        description="General Medicine Consultation + HbA1c Lab Panel",
        amount_inr=1450,
        status=InvoiceStatus.PENDING_PAYMENT,
        insurance_provider="Star Health Insurance (Mock)",
        policy_number="SH-IN-8841209",
        insurance_verified=False,
        missing_insurance_docs="Signed pre-authorisation form & ID proof pending",
    )
    inv2 = Invoice(
        patient_id=pat1.id,
        description="Cardiology Screening Consultation",
        amount_inr=900,
        status=InvoiceStatus.PAID,
        insurance_provider=None,
        insurance_verified=False,
    )
    db.add_all([ref1, inv1, inv2])
    db.commit()
