from typing import Any

import pytest
from fastapi.testclient import TestClient

from schemapilot_api.main import create_app
from schemapilot_api.proposal import SchemaProposal
from schemapilot_api.providers.base import (
    Language,
    ProviderBusyError,
    ProviderError,
    RequestDeclinedError,
)
from schemapilot_api.rate_limit import HOUR_IN_SECONDS, HourlyLimit
from schemapilot_api.settings import Settings

REQUEST = {"description": "An online store with orders", "language": "en"}


class StubProvider:
    def __init__(self, result: SchemaProposal | ProviderError) -> None:
        self.result = result
        self.requests: list[tuple[str, Language]] = []

    async def propose(self, description: str, language: Language) -> SchemaProposal:
        self.requests.append((description, language))
        if isinstance(self.result, ProviderError):
            raise self.result
        return self.result


@pytest.fixture(autouse=True)
def without_provider_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SCHEMAPILOT_ASSISTANT_PROVIDER", raising=False)


def test_is_off_by_default() -> None:
    client = TestClient(create_app())
    assert client.get("/assistant").json() == {"available": False}
    response = client.post("/assistant/proposals", json=REQUEST)
    assert (response.status_code, response.json()) == (503, {"error": "unavailable"})


def test_returns_the_proposal(proposal_data: dict[str, Any]) -> None:
    provider = StubProvider(SchemaProposal.model_validate(proposal_data))
    client = TestClient(create_app(provider=provider))
    assert client.get("/assistant").json() == {"available": True}
    response = client.post("/assistant/proposals", json=REQUEST)
    assert (response.status_code, response.json()) == (200, proposal_data)
    assert provider.requests == [("An online store with orders", "en")]


@pytest.mark.parametrize(
    "changes",
    [{"description": "shop"}, {"description": "x" * 4001}, {"language": "de"}],
)
def test_rejects_invalid_requests(changes: dict[str, str]) -> None:
    provider = StubProvider(ProviderError())
    client = TestClient(create_app(provider=provider))
    assert client.post("/assistant/proposals", json=REQUEST | changes).status_code == 422
    assert provider.requests == []


@pytest.mark.parametrize(
    ("error", "status", "code"),
    [
        (ProviderError("secret detail"), 502, "failed"),
        (ProviderBusyError(), 429, "busy"),
        (RequestDeclinedError(), 422, "declined"),
    ],
)
def test_reports_failures_without_details(error: ProviderError, status: int, code: str) -> None:
    client = TestClient(create_app(provider=StubProvider(error)))
    response = client.post("/assistant/proposals", json=REQUEST)
    assert (response.status_code, response.json()) == (status, {"error": code})


def test_stops_at_the_hourly_limit() -> None:
    provider = StubProvider(ProviderError())
    client = TestClient(create_app(Settings(assistant_hourly_limit=1), provider))
    client.post("/assistant/proposals", json=REQUEST)
    response = client.post("/assistant/proposals", json=REQUEST)
    assert (response.status_code, response.json()) == (429, {"error": "busy"})
    assert len(provider.requests) == 1


def test_limit_frees_up_after_an_hour() -> None:
    now = 0.0
    limit = HourlyLimit(1, lambda: now)
    assert limit.accept()
    assert not limit.accept()
    now = float(HOUR_IN_SECONDS)
    assert limit.accept()
