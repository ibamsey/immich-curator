# IP-2026-11-21: Investigations CRUD in Curator

**Traces to:** [D-US-002](../user-stories/deduction/US-002-manage-investigations-in-curator.md), [D-UC-007](../use-cases/deduction/UC-007-manage-investigations.md), [D-DES-010](../designs/deduction/DES-010-investigations-ui.md), [D-DES-004](../designs/deduction/DES-004-evidence-and-hypothesis-model.md), [ADR-0003](../adr/0003-tech-stack-and-engineering-practices.md), [ADR-0009](../adr/0009-deduction-indexes-and-ledger.md)  
**Status:** Done

## Goal

Add an Investigations main-menu page: card grid, full-screen brief editor, CRUD against `deduction_scope`.

## Prerequisites

Deduction tables applied (`db/family_integration.sql`).

## Tasks

1. Docs: D-US-002, D-UC-007, D-DES-010, this plan, index and floorplan updates.
2. `src/lib/deduction/scope.ts`: list, get, create, update, activate, delete; drop in-memory active-scope cache.
3. Brief form mapping + Vitest (`investigation-form.ts`).
4. `/api/investigations` and `/api/investigations/[id]`.
5. Route `/curator/investigations` (sync page + Suspense + data child) and client workspace (cards + Dialog).
6. Side nav + README + floorplan.

## Verification

- [x] `npm test` (lint on new files is clean; repo-wide lint has pre-existing errors)
- [x] Create, edit, activate, delete in the browser against the dev server
- [x] Active row is the one MCP `get_scope` would read (`SELECT … WHERE active = true`)

## Out of scope

Evidence/hypothesis editors; MCP tool changes beyond reading the latest active row from Postgres.
