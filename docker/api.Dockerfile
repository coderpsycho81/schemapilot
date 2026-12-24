FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim AS build
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY apps/api/pyproject.toml ./
COPY apps/api/src src
RUN uv sync --no-dev --no-editable

FROM python:3.15-slim-bookworm
ENV PATH=/app/.venv/bin:$PATH PYTHONUNBUFFERED=1
WORKDIR /app
COPY --from=build /app/.venv .venv
RUN useradd --system --no-create-home schemapilot
USER schemapilot
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/assistant', timeout=3)"]
CMD ["uvicorn", "schemapilot_api.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
