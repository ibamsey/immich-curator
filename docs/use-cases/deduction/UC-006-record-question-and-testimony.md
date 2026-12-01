# D-UC-006: Record a question and testimony

**Primary actor:** Ian (curator operator), via Cursor  
**Supporting actors:** ledger  
**Channel:** immich-curator MCP server  
**Preconditions:**

- An investigation is under way; one or more hypotheses may exist.

## Main flow

1. The assistant reaches a point only a person who knows the family can settle.
2. Cursor calls `ask_question` with the question, who it is for, subjects, and which hypotheses it would settle. Photograph ids may be listed to show.
3. `list_questions` returns open questions, ordered by how many hypotheses each would settle.
4. When Ian (or a relative through Ian) answers, Cursor calls `record_evidence` with kind `testimony` and `data.questionId`. The question is marked answered.

## Alternate flows

- A question with no linked hypothesis is still stored.
- An answer does not accept a hypothesis.

## Postconditions

- The question and, when given, the testimony exist in `family_integration`.
- Immich and Gramps records are unchanged.

**Traces to:** [D-US-001](../../user-stories/deduction/US-001-identify-people-from-cursor.md)  
**Informs:** [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md)
