# D-UC-007: Manage investigations in Curator

**Primary actor:** Ian (curator operator)  
**Supporting actors:** `family_integration` (`deduction_scope`)  
**Channel:** immich-curator SPA (`/curator/investigations`)  
**Preconditions:**

- Curator is running with `FAMILY_INTEGRATION_DATABASE_URL`.
- Deduction tables from [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md) exist.

## Main flow

1. Ian opens **Investigations**. Curator lists `deduction_scope` rows as cards, active first, then most recently updated.
2. Ian clicks a card. A full-screen modal shows the stored brief. Title, notes, families, places, dates, collections, custodians, correspondence, names, exclude, and policy are editable text (and simple lists).
3. Ian edits fields and saves. Curator writes `title` and `brief` on the same row and sets `updated_at`. Evidence and hypotheses keep that `scope_id`.
4. Ian marks the investigation **Active**. Other rows are set `active = false`. MCP `get_scope` reads this row.
5. Ian creates a new investigation from an empty brief (title required). Optionally it becomes active.

## Alternate flows

- Closing the modal with unsaved edits asks for confirmation in-app (no native `confirm`).
- Delete asks for confirmation. Related evidence, hypotheses, and questions keep their rows with `scope_id` set null.
- An empty list shows a create prompt.
- Tightening a brief does not delete ledger rows ([D-UC-001](./UC-001-set-investigation-scope.md)).

## Postconditions

- At most one `deduction_scope` row is `active`.
- No Immich or Gramps record is created or updated.

**Traces to:** [D-US-002](../../user-stories/deduction/US-002-manage-investigations-in-curator.md)  
**Informs:** [D-DES-010](../../designs/deduction/DES-010-investigations-ui.md)
