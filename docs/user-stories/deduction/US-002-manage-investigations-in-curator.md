# D-US-002: Manage investigations in Curator

## Narrative

Ian keeps several deduction briefs at once: a South Devon window, a pouch of prints, a wedding set. Each brief is an investigation (`deduction_scope` in [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md)). Until now he could only set the active brief through Cursor. He needs the same records in Curator: browse them as cards, open one full-screen, and edit the title, families, places, dates, notes and other brief fields without leaving the app.

## Stories

As **Ian**, I want a Curator menu for investigations, so that I can open the briefs the agent files evidence under.

As **Ian**, I want each investigation on a card, so that I can see which is active and what it covers without reading JSON.

As **Ian**, I want to open an investigation in a full-screen editor and change its main text fields, so that I can tighten or rename a brief and keep the same ledger rows.

As **Ian**, I want to create, activate, and delete investigations, so that drafts and finished work do not share one overwrite-only slot.

## Acceptance criteria

- [ ] Curator left nav includes **Investigations** at `/curator/investigations`.
- [ ] The page lists investigations as cards (title, dates, families, places, active state, ledger counts), not a plain table.
- [ ] Selecting a card opens a full-screen modal with the brief fields editable.
- [ ] Create, save, activate, and delete persist to `deduction_scope`.
- [ ] Activating one investigation makes it the brief `get_scope` returns.
- [ ] Deleting an investigation does not delete its evidence or hypotheses; they become unscoped.

## Notes

Traces to [D-UC-007](../../use-cases/deduction/UC-007-manage-investigations.md), [D-DES-010](../../designs/deduction/DES-010-investigations-ui.md), [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md).
