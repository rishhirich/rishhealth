# ABDM (Ayushman Bharat Digital Mission) & DPDP Act Integration Plan

> **Important Notice:** RishHealth currently uses **mock ABDM/ABHA fields** (`abdm_facility_id`, `abha_id`, and `/api/v1/abdm/verify-abha`). No live connection to National Health Authority (NHA) or government databases is active in this MVP.

## 1. Official ABDM Milestones for Future Production Integration

1. **M1 — ABHA Creation & Verification (HIP/HIU):**
   - Integrate with NHA ABDM Sandbox (`https://abhasbx.abdm.gov.in`) using OAuth2 client credentials (`clientId`, `clientSecret`).
   - Support Aadhaar OTP / Mobile OTP ABHA verification and Care Context linking.
2. **M2 — Health Information Provider (HIP):**
   - Expose FHIR R4-compliant clinical bundles (OPConsultation, DiagnosticReport, Prescription) via the ABDM Gateway.
   - Register hospital facilities in the **Healthcare Facilities Registry (HFR)** and doctors in the **Healthcare Professionals Registry (HPR)**.
3. **M3 — Health Information User (HIU) & Consent Manager:**
   - Request patient consent artifacts via the ABDM Consent Manager before fetching external longitudinal health records.

## 2. DPDP Act (Digital Personal Data Protection Act, India) Alignment
- **Explicit Consent:** Patient self-registration requires `dpdp_consent_given=True` with UTC timestamp (`dpdp_consent_timestamp`).
- **Purpose Limitation & RBAC:** Patients can only access their own records; clinical summaries require `doctor` or `admin` roles.
- **Immutable Audit Trail:** All logins, record views, AI clinical summaries, and document uploads are recorded in `audit_logs` and `ai_tool_execution_logs`.
- **External AI Safeguard:** Do not send real patient PII/PHI to external LLM APIs without Data Processing Agreements (DPAs) and explicit patient consent.
