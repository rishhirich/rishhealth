import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image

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


def test_ai_receptionist_english_hindi_and_escalation(client: TestClient):
    token = get_token(client, "reception@rishhealth.in")
    headers = {"Authorization": f"Bearer {token}"}

    # English fee query
    res_en = client.post(
        "/api/v1/ai/receptionist",
        headers=headers,
        json={"message": "What are the consultation fees?", "language": "en"},
    )
    assert res_en.status_code == 200
    assert "500" in res_en.json()["reply"]
    assert res_en.json()["escalated_to_human"] is False

    # Hindi query
    res_hi = client.post(
        "/api/v1/ai/receptionist",
        headers=headers,
        json={"message": "विभाग और फीस बताएं", "language": "hi"},
    )
    assert res_hi.status_code == 200
    assert "सामान्य चिकित्सा" in res_hi.json()["reply"]

    # Emergency escalation
    res_esc = client.post(
        "/api/v1/ai/receptionist",
        headers=headers,
        json={"message": "Patient has severe chest pain emergency!", "language": "en"},
    )
    assert res_esc.status_code == 200
    assert res_esc.json()["escalated_to_human"] is True


def test_patient_assistant_and_clinical_summary_rbac(client: TestClient):
    pat_token = get_token(client, "rahul.verma@example.in")
    pat_headers = {"Authorization": f"Bearer {pat_token}"}

    # Patient assistant works for patient
    res_pa = client.post(
        "/api/v1/ai/patient-assistant",
        headers=pat_headers,
        json={"message": "Explain my latest lab report", "language": "en"},
    )
    assert res_pa.status_code == 200
    assert "6.9%" in res_pa.json()["reply"]

    # Patient MUST NOT access doctor-facing clinical summary
    res_forbidden = client.get("/api/v1/ai/clinical-summary/1", headers=pat_headers)
    assert res_forbidden.status_code == 403

    # Doctor CAN access clinical summary with citations & disclaimer
    doc_token = get_token(client, "dr.ananya@rishhealth.in")
    doc_headers = {"Authorization": f"Bearer {doc_token}"}
    res_doc = client.get("/api/v1/ai/clinical-summary/1", headers=doc_headers)
    assert res_doc.status_code == 200
    data = res_doc.json()
    assert data["patient_name"] == "Rahul Verma"
    assert len(data["citations"]) >= 1
    assert "Not a confirmed medical diagnosis" in data["disclaimer"]


def test_medical_document_image_upload_and_tool_logs(client: TestClient):
    pat_token = get_token(client, "rahul.verma@example.in")
    pat_headers = {"Authorization": f"Bearer {pat_token}"}

    # Create a tiny valid PNG in memory
    img = Image.new("RGB", (100, 100), color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    up_res = client.post(
        "/api/v1/documents/upload",
        headers=pat_headers,
        files={"file": ("test_lab_report.png", buf, "image/png")},
    )
    assert up_res.status_code == 201, up_res.text
    assert up_res.json()["document_type"] == "Lab Report"

    # Admin can inspect AI tool execution logs
    admin_token = get_token(client, "admin@rishhealth.in")
    logs_res = client.get(
        "/api/v1/ai/tool-logs",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert logs_res.status_code == 200
    assert len(logs_res.json()) >= 1
