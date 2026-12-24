"""The proposal format, which mirrors `packages/schema-core/src/proposal.ts`."""

from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, StringConstraints, model_validator

MAX_TABLES = 40
MAX_COLUMNS = 60

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=63)]
Text = Annotated[str, StringConstraints(max_length=2000)]

ColumnTypeName = Literal[
    "smallint",
    "integer",
    "bigint",
    "decimal",
    "real",
    "double",
    "boolean",
    "varchar",
    "char",
    "text",
    "enum",
    "date",
    "time",
    "timestamp",
    "timestamptz",
    "uuid",
    "json",
    "binary",
]


class ProposedColumn(BaseModel):
    name: Name
    type: ColumnTypeName
    length: int | None = Field(description="Only for varchar and char")
    precision: int | None = Field(description="Only for decimal")
    scale: int | None = Field(description="Only for decimal")
    values: list[str] | None = Field(description="Only for enum: the allowed values")
    nullable: bool
    unique: bool
    description: Text


class ProposedTable(BaseModel):
    name: Name
    description: Text
    columns: list[ProposedColumn] = Field(max_length=MAX_COLUMNS)


class ProposedRelationship(BaseModel):
    parent: Name = Field(description="The table that is referred to")
    child: Name = Field(description="The table that refers to the parent")
    cardinality: Literal["oneToOne", "oneToMany", "manyToMany"]


class SchemaProposal(BaseModel):
    summary: Text
    tables: list[ProposedTable] = Field(min_length=1, max_length=MAX_TABLES)
    relationships: list[ProposedRelationship]
    decisions: list[Text]

    @model_validator(mode="after")
    def check_table_names(self) -> Self:
        names = {table.name.lower() for table in self.tables}
        if len(names) != len(self.tables):
            raise ValueError("Table names must be different")
        for relationship in self.relationships:
            if not {relationship.parent.lower(), relationship.child.lower()} <= names:
                raise ValueError("Relationships must connect proposed tables")
        return self
