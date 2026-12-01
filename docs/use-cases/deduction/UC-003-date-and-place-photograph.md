# D-UC-003: Date and place a photograph

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** Immich API, analysis cache  
**Channel:** immich-curator MCP server  
**Preconditions:**

- A photograph exists in the target library.
- [D-UC-001](./UC-001-set-investigation-scope.md) may have limited the set.

## Main flow

1. Ian names a photograph (file name, asset id, or a search).
2. Cursor calls `search_assets` and/or `get_asset_dossier` for what is already known: description, faces, tags, print size, paired reverse, existing analyses.
3. Cursor calls `get_asset_image` (`whole`, `annotated`, `region` as needed). The agent reads attire, hair, format, and any inscription.
4. Cursor may look up a studio or format with `get_reference` and store research with `save_reference`.
5. Cursor calls `save_asset_analysis` with kind `dating` (and optionally `transcription`, `scene`, `faces`, `physical`). Status is `proposed`.
6. The result is attached to the photograph (Immich asset metadata if the curator key can write it; otherwise a row in `family_integration`). Immich capture date is not changed. No person is renamed.

## Alternate flows

- The photograph already has a pinned analysis: `save_asset_analysis` refuses to overwrite it.
- `get_asset_image` with `documentId` (a Gramps letter page) is refused until letter tools exist.

## Postconditions

- A proposed analysis is stored against the photograph.
- Immich people, faces, and Gramps records are unchanged. Capture dates remain scan dates.

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md)  
**Informs:** [D-DES-005](../../designs/deduction/DES-005-image-dating-and-analysis-cache.md), [ADR-0009](../../adr/0009-deduction-indexes-and-ledger.md)
