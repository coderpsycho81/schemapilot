import logging
from typing import Annotated, Literal

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, StringConstraints

from .proposal import SchemaProposal
from .providers import create_provider
from .providers.base import (
    Language,
    ProviderBusyError,
    ProviderError,
    RequestDeclinedError,
    SchemaProvider,
)
from .rate_limit import HourlyLimit
from .settings import Settings

logger = logging.getLogger("uvicorn.error")

ErrorCode = Literal["unavailable", "busy", "declined", "failed"]

STATUS_CODES: dict[ErrorCode, int] = {
    "unavailable": 503,
    "busy": 429,
    "declined": 422,
    "failed": 502,
}


class AssistantError(Exception):
    def __init__(self, code: ErrorCode) -> None:
        super().__init__(code)
        self.code: ErrorCode = code


class AssistantStatus(BaseModel):
    available: bool


class ProposalRequest(BaseModel):
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=4000)
    ]
    language: Language


def create_app(settings: Settings | None = None, provider: SchemaProvider | None = None) -> FastAPI:
    settings = settings or Settings()
    provider = provider or create_provider(settings)
    limit = HourlyLimit(settings.assistant_hourly_limit)
    app = FastAPI(title="SchemaPilot API")

    @app.exception_handler(AssistantError)
    async def report_error(_request: Request, error: AssistantError) -> JSONResponse:
        return JSONResponse({"error": error.code}, status_code=STATUS_CODES[error.code])

    @app.get("/assistant")
    async def status() -> AssistantStatus:
        return AssistantStatus(available=provider is not None)

    @app.post("/assistant/proposals")
    async def propose(request: ProposalRequest) -> SchemaProposal:
        if provider is None:
            raise AssistantError("unavailable")
        if not limit.accept():
            raise AssistantError("busy")
        try:
            return await provider.propose(request.description, request.language)
        except RequestDeclinedError as error:
            raise AssistantError("declined") from error
        except ProviderBusyError as error:
            raise AssistantError("busy") from error
        except ProviderError as error:
            logger.warning("No proposal: %s", error)
            raise AssistantError("failed") from error

    return app
