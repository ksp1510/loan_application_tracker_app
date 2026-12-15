import os

# Fake AWS settings so boto3 never touches a real account; moto intercepts every call.
os.environ.update(
    AWS_ACCESS_KEY_ID="testing",
    AWS_SECRET_ACCESS_KEY="testing",
    AWS_DEFAULT_REGION="us-east-1",
    S3_BUCKET="test-bucket",
)

import httpx  # noqa: E402
import pytest  # noqa: E402
import pytest_asyncio  # noqa: E402
from mongomock_motor import AsyncMongoMockClient  # noqa: E402
from moto import mock_aws  # noqa: E402

from app.main import app  # noqa: E402
from app.services import application_service  # noqa: E402
from app.utils import file_handler  # noqa: E402
from app.utils.db import mongodb  # noqa: E402


@pytest.fixture
def db(monkeypatch):
    database = AsyncMongoMockClient()["loan_tracker_test"]
    monkeypatch.setattr(application_service, "db", database)

    async def _get_db():
        return database

    app.dependency_overrides[mongodb.get_db] = _get_db
    yield database
    app.dependency_overrides.clear()


@pytest.fixture
def s3():
    with mock_aws():
        file_handler.s3_client.create_bucket(Bucket=file_handler.S3_BUCKET)
        yield file_handler.s3_client


@pytest_asyncio.fixture
async def client(db, s3):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


def applicant(first="Jane", last="Doe", **overrides) -> dict:
    data = {
        "first_name": first,
        "last_name": last,
        "date_of_birth": "1990-01-01",
        "SIN": "123456789",
        "address": {"street": "1 Main St", "city": "Toronto", "province": "ON", "postal_code": "M5V 2T6"},
        "duration_at_address": 3,
        "rent": 1500,
        "cell_phone": "416-555-1234",
        "email": "jane@example.com",
        "marital_status": "Single",
        "dependents": 0,
        "status_in_canada": "Citizen",
    }
    data.update(overrides)
    return data
