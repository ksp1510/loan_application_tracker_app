import pytest

from tests.conftest import applicant

pytestmark = pytest.mark.asyncio
PDF = ("contract.pdf", b"%PDF-1.4 test", "application/pdf")


async def create(client, **kwargs) -> str:
    resp = await client.post("/applications", json={"main_applicant": applicant(**kwargs), "amount": 5000})
    assert resp.status_code == 200, resp.text
    return resp.json()["id"]


async def test_create_list_and_filter(client):
    await create(client)
    app_id = await create(client, first="John", last="Smith")
    await client.patch(f"/applications/{app_id}", json={"status": "FUNDED"})

    assert len((await client.get("/applications")).json()) == 2
    funded = (await client.get("/applications", params={"status": "FUNDED"})).json()
    assert [a["_id"] for a in funded] == [app_id]


async def test_validation_rejects_bad_postal_code(client):
    bad = applicant(address={"street": "x", "city": "y", "province": "ON", "postal_code": "12345"})
    assert (await client.post("/applications", json={"main_applicant": bad})).status_code == 422


async def test_search_by_name(client):
    await create(client)
    resp = await client.get("/applications/search", params={"first_name": "ja", "last_name": "do"})
    assert resp.status_code == 200 and resp.json()["main_applicant"]["first_name"] == "Jane"


async def test_unknown_or_malformed_ids_are_404(client):
    assert (await client.patch("/applications/507f1f77bcf86cd799439011", json={"notes": "x"})).status_code == 404
    assert (await client.patch("/applications/not-an-id", json={"notes": "x"})).status_code == 404
    assert (await client.get("/applications/not-an-id/files")).status_code == 404
    assert (await client.get("/applications/not-an-id/download", params={"file_type": "contract"})).status_code == 404


async def test_upload_list_download_and_delete_files(client, s3):
    app_id = await create(client)
    up = await client.post(f"/applications/{app_id}/upload", params={"file_type": "contract"}, files={"file": PDF})
    assert up.status_code == 200
    assert up.json()["s3_key"] == f"doe_jane_{app_id}/contract.pdf"

    assert (await client.get(f"/applications/{app_id}/files")).json() == ["contract.pdf"]

    down = await client.get(f"/applications/{app_id}/download", params={"file_type": "contract"})
    assert down.status_code == 200 and down.content == PDF[1]

    missing = await client.get(f"/applications/{app_id}/download", params={"file_type": "pay_stub"})
    assert missing.status_code == 404

    deleted = await client.delete(f"/applications/{app_id}")
    assert deleted.json()["deleted_files"] == 1
    assert s3.list_objects_v2(Bucket="test-bucket").get("KeyCount") == 0
    assert (await client.get("/applications")).json() == []


async def test_upload_rejects_non_pdf(client):
    app_id = await create(client)
    resp = await client.post(f"/applications/{app_id}/upload", params={"file_type": "contract"},
                             files={"file": ("a.txt", b"hi", "text/plain")})
    assert resp.status_code == 415


async def test_multi_type_upload(client):
    app_id = await create(client)
    resp = await client.post(f"/applications/{app_id}/upload-multi-type",
                             files={"contract": PDF, "pay_stub": ("pay.pdf", b"%PDF", "application/pdf")})
    assert resp.status_code == 200 and len(resp.json()["uploaded"]) == 2


@pytest.mark.parametrize("fmt,magic", [("pdf", b"%PDF"), ("excel", b"PK")])
async def test_report_downloads(client, fmt, magic):
    await create(client)
    resp = await client.get("/report/download", params={"format": fmt})
    assert resp.status_code == 200 and resp.content.startswith(magic)


async def test_paginated_report(client):
    for i in range(3):
        await create(client, first=f"A{i}")
    body = (await client.get("/report", params={"page": 2, "page_size": 2})).json()
    assert body["total"] == 3 and body["pages"] == 2 and len(body["data"]) == 1


async def test_get_application_by_id(client):
    app_id = await create(client)
    resp = await client.get(f"/applications/{app_id}")
    assert resp.status_code == 200 and resp.json()["_id"] == app_id
    assert (await client.get("/applications/507f1f77bcf86cd799439011")).status_code == 404


async def test_report_date_range_includes_the_end_date(client):
    from datetime import datetime, timedelta

    await create(client)
    today = datetime.utcnow().date()
    one_day = {"start_date": today.isoformat(), "end_date": today.isoformat()}
    assert (await client.get("/report", params=one_day)).json()["total"] == 1

    yesterday = {"start_date": (today - timedelta(days=1)).isoformat(),
                 "end_date": (today - timedelta(days=1)).isoformat()}
    assert (await client.get("/report", params=yesterday)).json()["total"] == 0

    assert (await client.get("/report", params={"end_date": today.isoformat()})).json()["total"] == 1
    assert (await client.get("/report", params={"start_date": "not-a-date"})).status_code == 400
