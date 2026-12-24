from typing import Literal, Protocol

from ..proposal import SchemaProposal

Language = Literal["en", "tr"]


class ProviderError(Exception):
    """The provider could not produce a usable proposal."""


class ProviderBusyError(ProviderError):
    """The provider accepts no more requests for now."""


class RequestDeclinedError(ProviderError):
    """The provider refused to answer the description."""


class SchemaProvider(Protocol):
    async def propose(self, description: str, language: Language) -> SchemaProposal:
        """Design a schema, raising `ProviderError` when that fails."""
        ...
