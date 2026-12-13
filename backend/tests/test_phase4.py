import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_mock_abdm_abha_verification(client: TestClient):
    login_res = client.post(
        "/api/v1/auth/login",
        data={"username": "rahul.verma@example.in", "password": "RishHealth@2026"},
    )
    assert login_res.status_code == 200
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    valid_res = client.post(
        "/api/v1/abdm/verify-abha",
        headers=headers,
        json={"abha_id": "91-4821-7734-1092"},
    )
    assert valid_res.status_code == 200
    assert valid_res.json()["format_valid"] is True
    assert valid_res.json()["live_abdm_connected"] is False

    invalid_res = client.post(
        "/api/v1/abdm/verify-abha",
        headers=headers,
        json={"abha_id": "12345"},
    )
    assert invalid_res.status_code == 200
    assert invalid_res.json()["format_valid"] is False
