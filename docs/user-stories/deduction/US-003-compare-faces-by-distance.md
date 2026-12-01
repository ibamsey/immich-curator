# D-US-003: Compare faces by embedding distance

## Narrative

Ian is identifying unnamed faces from Cursor. Immich’s people ranking gives an order against each named person’s one feature face, never a distance, and never a comparison between two isolated faces. Many of the remaining unknowns are isolated: Immich did not put them in a cluster.

Ian asks which other faces look like this one, including other unnamed faces. The assistant returns nearest faces with a cosine distance from Immich’s embeddings. It can also group isolated faces that are close to each other. Ian uses those groups as evidence. Nothing is written to Immich people, faces, or clusters.

## Stories

**Ian (similar faces)**  
As **Ian**, I want the nearest faces to an unnamed face by embedding distance, so that I can see other photographs of the same person and other unnamed look-alikes, not only a rank against named people.

**Ian (suggested groups)**  
As **Ian**, I want isolated faces grouped when they are close in embedding space, so that I can treat a set of photographs as one unknown person before any name is written.

## Acceptance criteria

- [ ] `find_similar_faces` returns other faces with a cosine distance; a manual face is refused.
- [ ] Results include isolated faces, not only named people.
- [ ] `cluster_unknown_faces` returns suggested groups and does not create Immich people or clusters.
- [ ] The Immich database is read with a dedicated read-only role. The connection string is not in git.
- [ ] API keys and the MCP bearer token stay in the server environment.

## Notes

- Channel: immich-curator MCP (`http://10.0.2.77:3020/mcp`).
- Use case: [D-UC-008](../../use-cases/deduction/UC-008-find-similar-faces.md).
- Designs: [D-DES-001](../../designs/deduction/DES-001-problem-and-approach.md) (open question 1, decided), [D-DES-006](../../designs/deduction/DES-006-mcp-tool-specifications.md) §12 and §12b.
- ADR: [0010](../../adr/0010-readonly-immich-face-search.md); amends [0001](../../adr/0001-server-side-immich-api.md) and [0009](../../adr/0009-deduction-indexes-and-ledger.md).
- Out of this story: accepting a hypothesis; writing names or clusters to Immich; lowering Immich’s `minFaces`.
