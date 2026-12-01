# D-US-004: Review and revisit investigations in Curator

## Narrative

Ian starts an investigation from Cursor with a prompt. The agent works through the MCP tools and, as it goes, records what it finds in the investigation's ledger: evidence citing photographs and faces, hypotheses with confidence, questions for relatives, and a short summary of the visit.

Later — not in the chat, which has gone — Ian opens the investigation in Curator. He sees what the agent found: thumbnails of the photographs and face crops the evidence cites, each with the sentence that explains it; the hypotheses and their status; the open questions; and a log of the agent's visits. He can enlarge a thumbnail, and he can add his own notes, which are kept apart from the agent's observations.

On another day, Ian tells the agent to revisit the investigation by its short reference ("continue 7K2Q"). The agent reads what is already recorded, finds new evidence, and strengthens or withdraws hypotheses. The investigation view shows the new visit and the stronger case.

## Stories

**Ian (results that persist)**  
As **Ian**, I want the agent to record its findings in the investigation while it works, so that the investigation is the record and the chat can be thrown away.

**Ian (see the pictures)**  
As **Ian**, I want the findings shown with thumbnails of the photographs and faces they cite, with the explanation beside each, so that I can understand the case at a glance and enlarge what I need.

**Ian (my own notes)**  
As **Ian**, I want to add notes to an investigation in Curator, kept as mine, so that what I remember or decide sits beside what the agent observed without overwriting it.

**Ian (revisit by reference)**  
As **Ian**, I want each investigation to have a short reference I can quote in a prompt, so that the agent picks up where it left off and the visit is logged.

## Acceptance criteria

- [ ] A session row is written when the agent starts and ends a visit; the investigation view lists visits with their summaries.
- [ ] The investigation view shows evidence with a thumbnail for each cited face or photograph (face crop when the subject is a face), the statement as its caption, and enlargement on demand.
- [ ] Hypotheses are listed with type, summary, confidence, status and their cited evidence; questions with their status.
- [ ] Ian can add a note from the view; it is stored as evidence recorded by Ian and is visibly his.
- [ ] Agent-recorded evidence is not editable from the view.
- [ ] Each investigation has a short unique reference shown on the card and the view; MCP tools accept it wherever an investigation is named.
- [ ] A revisit prompt quoting the reference reaches the same scope, ledger and sessions.
- [ ] No Immich or Gramps records are changed by viewing or by notes.

## Notes

- Builds on [D-US-002](./US-002-manage-investigations-in-curator.md) (brief CRUD). This story is the findings, not the brief.
- Use case: [D-UC-009](../../use-cases/deduction/UC-009-review-investigation-findings.md).
- Designs: [D-DES-004](../../designs/deduction/DES-004-evidence-and-hypothesis-model.md) (ledger, sessions), [D-DES-011](../../designs/deduction/DES-011-investigation-findings-view.md) (the view), [D-DES-007](../../designs/deduction/DES-007-agent-prompts.md) (charter: record as you go).
- Out of this story: accepting hypotheses from the view; editing the agent's records; letters.
