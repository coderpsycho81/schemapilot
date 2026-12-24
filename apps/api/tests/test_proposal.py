from typing import Any, get_args

import pytest
from pydantic import ValidationError

from schemapilot_api.proposal import ColumnTypeName, SchemaProposal


def test_reads_every_type_without_changing_the_data(proposal_data: dict[str, Any]) -> None:
    proposal = SchemaProposal.model_validate(proposal_data)
    assert proposal.model_dump() == proposal_data
    used = {column.type for table in proposal.tables for column in table.columns}
    assert used == set(get_args(ColumnTypeName))


def test_rejects_repeated_tables(proposal_data: dict[str, Any]) -> None:
    proposal_data["tables"][1]["name"] = "Customers"
    with pytest.raises(ValidationError, match="must be different"):
        SchemaProposal.model_validate(proposal_data)


def test_rejects_relationships_to_unknown_tables(proposal_data: dict[str, Any]) -> None:
    proposal_data["relationships"][0]["parent"] = "suppliers"
    with pytest.raises(ValidationError, match="must connect proposed tables"):
        SchemaProposal.model_validate(proposal_data)
