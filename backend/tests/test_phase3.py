import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def get_token(client: TestClient, email: str, password: str = "RishHealth@2026") -> str:
    res = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_referral_create_and_doctor_approve(client: TestClient):
    doc_token = get_token(client, "dr.ananya@rishhealth.in")
    headers = {"Authorization": f"Bearer {doc_token}"}

    # Create referral
    create_res = client.post(
        "/api/v1/referrals",
        headers=headers,
        json={
            "patient_id": 1,
            "target_department_id": 2,
            "reason": "Cardiology evaluation for hypertension",
            "urgency": "priority",
        },
    )
    assert create_res.status_code == 201
    ref_id = create_res.json()["id"]
    assert create_res.json()["doctor_approved"] is False

    # Doctor approves referral
    app_res = client.patch(f"/api/v1/referrals/{ref_id}/approve", headers=headers)
    assert app_res.status_code == 200
    assert app_res.json()["doctor_approved"] is True
    assert app_res.json()["status"] == "approved"


def test_billing_draft_invoice_and_insurance_guardrail(client: TestClient):
    bill_token = get_token(client, "billing@rishhealth.in")
    headers = {"Authorization": f"Bearer {bill_token}"}

    draft_res = client.post(
        "/api/v1/invoices/draft",
        headers=headers,
        json={
            "patient_id": 1,
            "description": "ECG + Blood Panel",
            "amount_inr": 1200,
            "insurance_provider": "HDFC ERGO (Mock)",
            "policy_number": "HE-99210",
            "missing_insurance_docs": "PAN Card copy pending",
        },
    )
    assert draft_res.status_code == 201
    inv_id = draft_res.json()["id"]

    # Verify insurance is NOT falsely marked verified
    list_res = client.get("/api/v1/invoices", headers=headers)
    assert list_res.status_code == 200
    created = next(i for i in list_res.json() if i["id"] == inv_id)
    assert created["insurance_verified"] is False
    assert "Unverified" in created["insurance_note"]

    # Mark paid
    paid_res = client.patch(
        f"/api/v1/invoices/{inv_id}/status",
        headers=headers,
        json={"status": "paid"},
    )
    assert paid_res.status_code == 200
    assert paid_res.json()["status"] == "paid"


def test_operations_metrics_and_analytics_agent(client: TestClient):
    admin_token = get_token(client, "admin@rishhealth.in")
    headers = {"Authorization": f"Bearer {admin_token}"}

    metrics_res = client.get("/api/v1/operations/metrics", headers=headers)
    assert metrics_res.status_code == 200
    metrics = metrics_res.json()
    assert metrics["total_patients"] >= 2
    assert len(metrics["department_volume"]) >= 5

    # Natural language analytics query
    nl_res = client.post(
        "/api/v1/ai/analytics",
        headers=headers,
        json={"question": "Which department had the highest number of patients?"},
    )
    assert nl_res.status_code == 200
    assert "underlying_figures" in nl_res.json()
    assert nl_res.json()["agent"] == "HospitalAnalyticsAgent"
