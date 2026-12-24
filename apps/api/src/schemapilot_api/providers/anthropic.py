import anthropic
from pydantic import ValidationError

from ..proposal import SchemaProposal
from .base import Language, ProviderBusyError, ProviderError, RequestDeclinedError
from .prompt import instructions_for

MAX_OUTPUT_TOKENS = 32_000
TIMEOUT_IN_SECONDS = 120
OVERLOADED_STATUS = 529


class AnthropicProvider:
    def __init__(self, model: str, client: anthropic.AsyncAnthropic | None = None) -> None:
        self._model = model
        self._client = client or anthropic.AsyncAnthropic(
            timeout=TIMEOUT_IN_SECONDS, max_retries=1
        )

    async def propose(self, description: str, language: Language) -> SchemaProposal:
        try:
            async with self._client.beta.messages.stream(
                model=self._model,
                max_tokens=MAX_OUTPUT_TOKENS,
                system=instructions_for(language),
                messages=[{"role": "user", "content": description}],
                output_config={"effort": "medium"},
                output_format=SchemaProposal,
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            ) as stream:
                message = await stream.get_final_message()
        except ValidationError as error:
            raise ProviderError("The reply does not match the proposal format") from error
        except anthropic.RateLimitError as error:
            raise ProviderBusyError("The provider's rate limit is reached") from error
        except anthropic.APIStatusError as error:
            if error.status_code == OVERLOADED_STATUS:
                raise ProviderBusyError("The provider is overloaded") from error
            raise ProviderError(f"The provider answered with status {error.status_code}") from error
        except anthropic.APIConnectionError as error:
            raise ProviderError("The provider could not be reached") from error

        if message.stop_reason == "refusal":
            raise RequestDeclinedError("The provider declined the description")
        if message.stop_reason != "end_turn" or message.parsed_output is None:
            raise ProviderError(f"The reply stopped early: {message.stop_reason}")
        return message.parsed_output
