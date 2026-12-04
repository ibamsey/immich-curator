# Deduction designs

How an agent, working through the curator MCP server ([ADR-0008](../../adr/0008-mcp-server.md)), uses everything known in Immich and Gramps to work out who is in the photographs, create the person records, and link them in both systems.

Story [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md) and use cases [D-UC-001](../../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-006](../../use-cases/deduction/UC-006-record-question-and-testimony.md) cover investigation and the ledger. [D-US-003](../../user-stories/deduction/US-003-compare-faces-by-distance.md) / [D-UC-008](../../use-cases/deduction/UC-008-find-similar-faces.md) add embedding distances. Implementation: [IP-2026-11-21-mcp-deduction-tools](../../implementation-plans/IP-2026-11-21-mcp-deduction-tools.md) (tiers 1 and 2), [IP-2026-11-21-find-similar-faces](../../implementation-plans/IP-2026-11-21-find-similar-faces.md). Storage: [ADR-0009](../../adr/0009-deduction-indexes-and-ledger.md), [ADR-0010](../../adr/0010-readonly-immich-face-search.md).

## Reading order

| ID | Title | What it answers | Status |
|----|-------|-----------------|--------|
| [D-DES-001](./DES-001-problem-and-approach.md) | Problem and approach | What the problem is, which approaches were considered, what is proposed, and the decisions still needed | Draft |
| [D-DES-002](./DES-002-data-sources-and-findings.md) | Data sources and findings | What the Immich and Gramps APIs offer, what the live library and tree contain, and the limits found | Draft |
| [D-DES-003](./DES-003-deduction-logic.md) | Deduction logic | The reasoning rules: eliminations, inferences, how evidence combines, strategy by photo type | Draft |
| [D-DES-004](./DES-004-evidence-and-hypothesis-model.md) | Evidence and hypothesis model | The records the agent keeps, their life cycle, storage, and how an accepted hypothesis becomes a write | Draft |
| [D-DES-005](./DES-005-image-dating-and-analysis-cache.md) | Image dating and the analysis cache | Dating a photograph from attire, hair, format and studio; caching results against the media | Draft |
| [D-DES-006](./DES-006-mcp-tool-specifications.md) | MCP tool specifications | The tools an identification agent needs, with inputs, outputs and backing API calls | Draft |
| [D-DES-007](./DES-007-agent-prompts.md) | Agent prompts | Prompts for gathering information and scanning for links and associations | Draft |
| [D-DES-008](./DES-008-letters-and-postcards.md) | Letters and postcards | How scanned and transcribed correspondence in Gramps becomes evidence, and how it connects to the photographs | Draft |
| [D-DES-009](./DES-009-names-and-transcription-conventions.md) | Names and transcription conventions | The catalogue name grammar, compliance classes for current names, and how parsed names are matched | Draft |
| [D-DES-010](./DES-010-investigations-ui.md) | Investigations card grid and editor | Curator nav, cards, and full-screen brief CRUD for `deduction_scope` | Draft |
| [D-DES-011](./DES-011-investigation-findings-view.md) | Investigation findings view | Findings tab: sessions, evidence thumbnails, hypotheses, operator notes, short reference | Draft |

Supporting resources:

| File | Purpose |
|------|---------|
| [scope-brief-template.md](./scope-brief-template.md) | The background you supply to narrow an investigation: families, places, dates, collections |
| [worked-examples.md](./worked-examples.md) | Six cases from the live library walked through the logic and the tools |

## Requirement to document mapping

| Asked for | Where |
|-----------|-------|
| a) Logical processes to make links and narrow identities | [D-DES-003](./DES-003-deduction-logic.md), with the record model in [D-DES-004](./DES-004-evidence-and-hypothesis-model.md) |
| b) Prompts to gather information and scan links and associations | [D-DES-007](./DES-007-agent-prompts.md) |
| c) MCP tool specifications | [D-DES-006](./DES-006-mcp-tool-specifications.md) |
| What Gramps and Immich make available | [D-DES-002](./DES-002-data-sources-and-findings.md) |
| Dating from clothing and hair, cached against the media | [D-DES-005](./DES-005-image-dating-and-analysis-cache.md) |
| Background information that limits scope | [scope-brief-template.md](./scope-brief-template.md) |
| Letters and postcards as a further source | [D-DES-008](./DES-008-letters-and-postcards.md); rules M1 to M14; prompts 16 and 17; tools 32 to 36 |
| Inaccurate and shortened names; the `???`, `(nee …)`, `(aka …)` convention; doubt in transcription | [D-DES-009](./DES-009-names-and-transcription-conventions.md); rules N1 to N11; the charter and prompt 6; tool 31 |
| Investigation briefs in Curator | [D-DES-010](./DES-010-investigations-ui.md) |

## Traceability

[D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md) and [D-UC-001](../../use-cases/deduction/UC-001-set-investigation-scope.md)–[D-UC-006](../../use-cases/deduction/UC-006-record-question-and-testimony.md) are the investigation and ledger slice (tiers 1 and 2). [D-US-002](../../user-stories/deduction/US-002-manage-investigations-in-curator.md) / [D-UC-007](../../use-cases/deduction/UC-007-manage-investigations.md) add Curator CRUD for those briefs. [D-US-003](../../user-stories/deduction/US-003-compare-faces-by-distance.md) / [D-UC-008](../../use-cases/deduction/UC-008-find-similar-faces.md) add embedding distances ([ADR-0010](../../adr/0010-readonly-immich-face-search.md)). [D-US-004](../../user-stories/deduction/US-004-review-investigation-findings.md) / [D-UC-009](../../use-cases/deduction/UC-009-review-investigation-findings.md) make the ledger the record of a visit (sessions, short references, charter v3) and add the findings view (D-DES-011). Accepting hypotheses, writing names, and letter tools remain later stories. [D-DES-001](./DES-001-problem-and-approach.md) still lists the fuller set of proposed use cases.

## Template

```markdown
# D-DES-NNN: Title

**Traces to:** (story and use cases once written)

## Goals / non-goals

## Design

## Open questions
```

## Revisions

| Date | Change |
|------|--------|
| 2026-11-21 | First set: D-DES-001 to D-DES-007, the scope brief template and worked examples |
| 2026-11-21 | Added letters and postcards (D-DES-008) and names and transcription conventions (D-DES-009). Updated the logic, model, dating, tools, prompts, brief and examples to match. |
| 2026-11-21 | Added investigations Curator UI (D-DES-010). |
| 2026-11-21 | Added the findings view (D-DES-011), sessions and short references (D-DES-004), session tools 37–38 (D-DES-006), charter v3 and summary v2 (D-DES-007), for D-US-004. |
| 2026-12-04 | Reworked the person-name convention in D-DES-009: one grammar, compliance classes for amending current names, and the wrench in DES-012 applies those classes. |

## Survey date

The figures quoted in these documents were read from the live systems on 2026-11-21 (Immich v3.3.5, Gramps Web API 3.25.1). All probes were read-only. Re-run them before relying on a number.
