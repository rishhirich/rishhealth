<<<<<<< HEAD
# RishHealth — AI-Powered Hospital Intelligence & Automation Platform (India MVP)

RishHealth is a production-minded healthcare SaaS MVP built for Indian hospitals, clinics, and diagnostic centres. It combines **clinical decision support** (doctor-facing intelligence) with **hospital administrative automation** (reception, scheduling, referrals, OCR documents, INR billing, and analytics).

> **Clinical & Compliance Notice:** RishHealth is a clinical decision-support and administrative assistance platform. It does **not** independently diagnose patients, prescribe medicines, or replace qualified healthcare professionals. All ABDM/ABHA and insurance verifications in this MVP are clearly labelled **mock implementations**.

---

## Core Modules (All 8 Implemented)
1. **AI Hospital Receptionist** — English & Hindi chat + browser Voice AI (Web Speech API), live INR consultation fees, department routing, and human escalation.
2. **AI Patient Assistant** — Strictly scoped to the patient's own appointments and reports, explaining medical documents in simple language.
3. **AI Clinical Intelligence Assistant** — Doctor-facing patient history synthesis, allergies, existing medications, missing info alerts, follow-up questions, and source citations.
4. **AI Medical Document Assistant** — PDF/JPG/PNG upload, text extraction (`pypdf` + mock/Gemini image OCR), classification, and structured metrics.
5. **Appointment & Specialist Referral Management** — Booking, rescheduling/cancellation, and doctor-approved specialist referrals.
6. **Hospital Operations Dashboard** — Live KPIs and Recharts visualizations for department volume and doctor workload.
7. **Billing & Insurance Assistant** — Indian Rupee (`₹`) draft invoices, payment tracking, missing document alerts, and unverified-insurance guardrails.
8. **Hospital Analytics & Intelligence** — Natural-language database queries returning live operational figures + AI Tool Execution History.

---

## Quick Start on macOS

### 1. Start the Backend (FastAPI)
```bash
cd backend
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
./venv/bin/uvicorn app.main:app --reload --port 8000
```
API docs: `http://localhost:8000/docs`

### 2. Configure Live Gemini AI (Optional)
The platform runs out of the box in local demo fallback mode. To enable live Gemini responses:
```bash
cd backend
cp .env.example .env
# Add your GEMINI_API_KEY="your-key" to .env
```

### 3. Start the Frontend (Next.js)
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in Chrome/Edge (recommended for Voice AI).

---

## Demo Accounts (Password: `RishHealth@2026`)
| Role | Email |
| :--- | :--- |
| Hospital Admin | `admin@rishhealth.in` |
| Doctor (General Medicine) | `dr.ananya@rishhealth.in` |
| Receptionist | `reception@rishhealth.in` |
| Patient | `rahul.verma@example.in` |
| Billing Staff | `billing@rishhealth.in` |
| Super Admin | `superadmin@rishhealth.in` |

---

## Running Automated Tests
```bash
cd backend
PYTHONPATH=. ./venv/bin/pytest -v
```

## Docker Deployment (PostgreSQL + Backend + Frontend)
```bash
docker compose up --build
```
=======
# rishhealth
AI-powered hospital management and intelligence platform
>>>>>>> 06fc9ce263408a0d89ef5e2e93663fee05aa9a4f
