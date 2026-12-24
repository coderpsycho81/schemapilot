import asyncio
from types import SimpleNamespace, TracebackType
from typing import Any, Self, cast

import anthropic
import pytest

from schemapilot_api.proposal import SchemaProposal
from schemapilot_api.providers.anthropic import AnthropicProvider
from schemapilot_api.providers.base import ProviderError, RequestDeclinedError


class StubMessages:
    """Stands in for the SDK's `beta.messages` and its stream."""

    def __init__(self, stop_reason: str, parsed_output: SchemaProposal | None) -> None:
        self.message = SimpleNamespace(stop_reason=stop_reason, parsed_output=parsed_output)
        self.request: dict[str, Any] = {}

    def stream(self, **request: Any) -> Self:
        self.request = request
        return self

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(
        self,
        _type: type[BaseException] | None,
        _error: BaseException | None,
        _traceback: TracebackType | None,
    ) -> None:
        return None

    async def get_final_message(self) -> SimpleNamespace:
        return self.message


def propose(messages: StubMessages) -> SchemaProposal:
    beta = SimpleNamespace(messages=messages)
    client = cast(anthropic.AsyncAnthropic, SimpleNamespace(beta=beta))
    return asyncio.run(AnthropicProvider("some-model", client).propose("Bir kütüphane", "tr"))


def test_asks_for_the_proposal_format(proposal_data: dict[str, Any]) -> None:
    expected = SchemaProposal.model_validate(proposal_data)
    messages = StubMessages("end_turn", expected)
    assert propose(messages) == expected
    assert messages.request["model"] == "some-model"
    assert messages.request["output_format"] is SchemaProposal
    assert messages.request["messages"] == [{"role": "user", "content": "Bir kütüphane"}]
    assert "in Turkish" in messages.request["system"]


def test_reports_a_refusal() -> None:
    with pytest.raises(RequestDeclinedError):
        propose(StubMessages("refusal", None))


@pytest.mark.parametrize("stop_reason", ["max_tokens", "schema_enforcement_failed", "end_turn"])
def test_discards_incomplete_replies(stop_reason: str) -> None:
    with pytest.raises(ProviderError):
        propose(StubMessages(stop_reason, None))
