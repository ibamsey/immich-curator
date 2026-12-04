# Person name compliance pass

Date: 2026-12-04 (applied, then verified dry-run)

Base URL: `http://127.0.0.1:3000` (replace host with your LAN name if needed, e.g. `http://10.0.2.77:3000`)

Named people: **103**. Unnamed (empty name, skipped): **33**.

After the pass: **95 compliant**, **8 need your decision**.

## Reformatted automatically (6)

One row (`[?]oralie ???`) was briefly written incorrectly as `Oralie ???`; that person was restored to `?oralie ???` and the parser was fixed before the final dry-run.

| Before | After |
|--------|-------|
| Col S.R.A. Hankey | Col. S. R. A. Hankey |
| Edna Harvey (nee Brain)) | Edna Harvey (nee Brain) |
| Ena Scragg ( nee French) | Ena Scragg (nee French) |
| Mrs  ??? Fraser | Mrs. ??? Fraser |
| Mrs ??? Snow | Mrs. ??? Snow |
| Mrs ??? Weymouth | Mrs. ??? Weymouth |

Re-run: `npm run test` is unrelated; use  
`node --conditions=react-server --env-file=.env.local --import ./src/mcp/preload.mjs --import tsx scripts/people/name-compliance-pass.ts --dry-run`

## Needs your decision (8)

### Bill French (aka lodger)

- **Problem:** A nickname is a name. Take the description out of the name (e.g. `Bill French` and keep “lodger” in notes or description).
- **Open:** http://127.0.0.1:3000/curator/people?personId=7cf9255b-067a-473a-812f-03c9502d45d3

### Dorothy Seaers (nee???)

- **Problem:** Marker is malformed — use `(nee Surname)` with a space and a real surname, not `(nee???)`.
- **Open:** http://127.0.0.1:3000/curator/people?personId=8c8ab150-2747-4d99-9a78-62cc53ada2e9

### Margret Michelmore (Steemson)

- **Problem:** Bare bracket — choose `(aka Steemson)`, `(nee Steemson)`, or `(formerly Steemson)`.
- **Open:** http://127.0.0.1:3000/curator/people?personId=ee9aa347-8bac-4257-949d-e7b0dcddafa5

### Single-word names (given *or* surname unknown)

Say which part it is: `Name ???` or `??? Name`.

| Name | Open |
|------|------|
| Humm | http://127.0.0.1:3000/curator/people?personId=6652bd31-ea76-4d1c-8cd3-555e37eb6661 |
| Merry | http://127.0.0.1:3000/curator/people?personId=135f73ea-ddcb-4739-a77f-c6b1bd3cf9f5 |
| Powell | http://127.0.0.1:3000/curator/people?personId=f9a8b9d8-7f13-4e11-b3f3-a7ff19cd5cba |
| Ritchie | http://127.0.0.1:3000/curator/people?personId=648ffa18-8923-4927-a7d6-f1b4f519a500 |
| Sarah | http://127.0.0.1:3000/curator/people?personId=c52d864d-7887-4508-a5a1-25b9b0bef5c6 |