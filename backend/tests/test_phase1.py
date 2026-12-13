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


def test_health(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_departments_and_doctors_public(client: TestClient):
    depts = client.get("/api/v1/departments")
    assert depts.status_code == 200
    assert len(depts.json()) >= 5

    docs = client.get("/api/v1/doctors")
    assert docs.status_code == 200
    assert len(docs.json()) >= 3


def test_patient_rbac_isolation(client: TestClient):
    patient_token = get_token(client, "rahul.verma@example.in")
    headers = {"Authorization": f"Bearer {patient_token}"}

    # Patient should only see their own record
    res = client.get("/api/v1/patients", headers=headers)
    assert res.status_code == 200
    patients = res.json()
    assert len(patients) == 1
    assert patients[0]["email"] == "rahul.verma@example.in"

    # Patient must NOT access audit logs
    audit_res = client.get("/api/v1/audit-logs", headers=headers)
    assert audit_res.status_code == 403


def test_admin_can_view_all_patients_and_audit_logs(client: TestClient):
    admin_token = get_token(client, "admin@rishhealth.in")
    headers = {"Authorization": f"Bearer {admin_token}"}

    res = client.get("/api/v1/patients", headers=headers)
    assert res.status_code == 200
    assert len(res.json()) >= 2

    audit_res = client.get("/api/v1/audit-logs", headers=headers)
    assert audit_res.status_code == 200
    assert len(audit_res.json()) >= 1


def test_patient_book_and_cancel_appointment(client: TestClient):
    patient_token = get_token(client, "rahul.verma@example.in")
    headers = {"Authorization": f"Bearer {patient_token}"}

    docs = client.get("/api/v1/doctors").json()
    doc = docs[0]

    book_res = client.post(
        "/api/v1/appointments",
        headers=headers,
        json={
            "doctor_id": doc["id"],
            "department_id": doc["department_id"],
            "appointment_date": "18-12-2026",
            "appointment_time": "03:00 PM",
            "reason": "Follow-up consultation",
        },
    )
    assert book_res.status_code == 201, book_res.text
    appt_id = book_res.json()["id"]

    cancel_res = client.patch(
        f"/api/v1/appointments/{appt_id}/status",
        headers=headers,
        json={"status": "cancelled", "notes": "Rescheduling to next week"},
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"
