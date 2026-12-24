from ..settings import Settings
from .anthropic import AnthropicProvider
from .base import SchemaProvider


def create_provider(settings: Settings) -> SchemaProvider | None:
    match settings.assistant_provider:
        case "anthropic":
            return AnthropicProvider(settings.assistant_model)
        case None:
            return None
