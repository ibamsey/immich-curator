# DES-012: Person name wrench

**Traces to:** [DES-005](./DES-005-people-catalogue-and-panel.md), [D-DES-009](./deduction/DES-009-names-and-transcription-conventions.md)  
**Status:** Draft

The allowable name, the terms, and the three compliance classes are [D-DES-009](./deduction/DES-009-names-and-transcription-conventions.md). This note is how the wrench applies that convention.

## Goals

- On the wrench, classify the current field with the same function as the compliance pass.
- When the class is `format`, replace the field with the canonical string and save.
- When the class is `decide`, leave the stored name and show that class's message.
- When the class is `compliant`, leave the field as it is.

## Non-goals

- Blocking Tab, Enter, or blur. Those still save the text as typed, including a name that does not yet comply.
- A second copy of the grammar. D-DES-009 is the grammar.
- Filling a `???`, choosing a marker for a bare bracket, or correcting spelling. Those are `name-correction` hypotheses.

## Where the action is

| Surface | Component |
|---------|-----------|
| People grid and the people panel | `PersonIdentityEditor` in `src/components/people/person-identity-editor.tsx` |
| Naming an unassigned face | `DetectionNameField` in `src/components/people/detection-name-field.tsx` |

Both call `classifyPersonNameCompliance` in `src/lib/people/person-name-compliance.ts`, which parses by [D-DES-009](./deduction/DES-009-names-and-transcription-conventions.md) and returns `compliant`, `format`, or `decide`.

The button label becomes **Check and format name**.

## What the button does

1. Classify the field text.
2. `format`: set the field to the canonical string and save through the existing commit path, including the merge check.
3. `decide`: show the message under the field. Do not change the stored name.
4. `compliant`: do nothing.

Pressing the wrench twice changes nothing. A `decide` result is the same message the compliance pass reports for that string.
