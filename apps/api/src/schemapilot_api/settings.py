from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from environment variables. Providers read their own keys."""

    model_config = SettingsConfigDict(env_prefix="SCHEMAPILOT_", env_ignore_empty=True)

    assistant_provider: Literal["anthropic"] | None = None
    assistant_model: str = "claude-opus-5-6"
    assistant_hourly_limit: int = Field(default=30, ge=1)
