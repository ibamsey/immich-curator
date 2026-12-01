# D-UC-009: Review investigation findings and revisit by reference

**Primary actor:** Ian (curator operator)  
**Supporting actors:** the agent via the MCP server; `family_integration` (`deduction_*`); Immich (thumbnails only)  
**Channel:** Curator UI for review; Cursor for the revisit  
**Preconditions:**

- An investigation exists (`deduction_scope`) with a short reference.
- The agent has recorded at least one session with evidence or hypotheses ([D-UC-004](./UC-004-propose-identity.md) and the charter in [D-DES-007](../../designs/deduction/DES-007-agent-prompts.md)).

## Main flow (review)

1. Ian opens the investigation from the Investigations grid ([D-UC-007](./UC-007-manage-investigations.md)). The editor now has a **Findings** view beside the brief.
2. Curator lists the sessions, newest first: when, by what agent, the closing summary, and how much was added.
3. Curator lists evidence grouped by subject: a face crop or photograph thumbnail from Immich, the statement as caption, kind, strength, who recorded it and when. Hovering (or tapping) enlarges the image.
4. Curator lists hypotheses with type, summary, confidence, status, and the cited evidence; and questions with status.
5. Ian adds a note on a finding or on the investigation. It is stored as evidence of kind `annotation` or `testimony`, recorded by Ian, subjects copied from what he annotated.

## Main flow (revisit)

6. On another day, Ian prompts the agent: *continue investigation `7K2Q`, look for …*
7. The agent resolves the reference, opens a session, reads the brief, prior evidence, hypotheses and open questions, and works as in [D-UC-004](./UC-004-propose-identity.md).
8. New findings are recorded against the same scope; hypotheses are strengthened, superseded or withdrawn, never silently edited.
9. The agent closes the session with a summary. The Findings view shows the new visit.

## Alternate flows

- No sessions yet: the Findings view says so and shows the brief only.
- A cited face or asset no longer exists in Immich: the row shows a placeholder and says the subject is gone; the evidence is not deleted.
- Ian deletes the investigation: ledger children keep their rows with `scope_id` nulled, as today ([D-UC-007](./UC-007-manage-investigations.md)).

## Postconditions

- Findings and visits are readable in Curator without the chat.
- Ian's notes are evidence recorded by him; agent records are unchanged.
- Immich and Gramps are unchanged.

**Traces to:** [D-US-004](../../user-stories/deduction/US-004-review-investigation-findings.md)  
**Informs:** [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md), [D-DES-011](../../designs/deduction/DES-011-investigation-findings-view.md), [D-DES-006](../../designs/deduction/DES-006-mcp-tool-specifications.md) §37–38
