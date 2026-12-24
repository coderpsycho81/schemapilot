import json
from pathlib import Path
from typing import Any

import pytest

FIXTURE = Path(__file__).parents[3] / "tests" / "fixtures" / "schema-proposal.json"


@pytest.fixture
def proposal_data() -> dict[str, Any]:
    """A proposal that the web application's tests read too, which keeps both formats in step."""
    data: dict[str, Any] = json.loads(FIXTURE.read_text(encoding="utf-8"))
    return data
