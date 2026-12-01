# D-DES-005: Image dating and the analysis cache

**Traces to:** no story yet; see [D-DES-001](./DES-001-problem-and-approach.md).

## Goals / non-goals

**Goals**

- Give every photograph a date window with reasons, since no file carries its real date.
- Use the image itself (clothing, hair, print format, studio) and outside research where text gives no date.
- Store each result against the media so it is worked out once.
- Do the same for the other things read from a photograph: transcription, scene, faces, physical form.

**Non-goals**

- An exact date from appearance. Fashion gives a window, usually ten to fifteen years wide.
- An automatic service that analyses the whole library unattended. Analysis is done by the agent, on request, within the brief.

## Design

### Why dating comes early

A window is what turns the tree into a short list. With a window, lifespan and age rules (H1, H2 in [D-DES-003](./DES-003-deduction-logic.md)) remove most candidates before any face is compared. Without one, every person in the tree remains possible.

### Dating rules

Each rule yields a window and a strength. Windows are then intersected.

| Rule | Signal | Typical window | Strength |
|------|--------|----------------|----------|
| D1 Stated date | A date in an inscription or description | Exact, or a year | Conclusive if contemporary; strong if a later annotation |
| D2 Occasion | A named occasion with a known date, or a tree event the photograph shows (a wedding) | Exact | Strong once the event is identified |
| D3 Known person's age | An accepted person with a birth date, and their apparent age | Birth year plus the age band, with the H2 tolerance | Strong for children, moderate for adults |
| D4 Studio | The years a named studio traded at that address | The trading years | Moderate to strong; depends on the source |
| D5 Format and mount | Carte de visite, cabinet card, postcard back and its printed design, snapshot size and border, deckle edge, colour process, square or rounded-corner prints, processor's back-stamp | From a few years to several decades; gives a firm earliest date | Strong as a floor (H7) |
| D6 Attire and hair | Women's dress, hats and hair; men's collars, lapels and hats; children's clothes; wedding dress | Ten to fifteen years | Moderate |
| D7 Uniform and insignia | Military, police, scout and nursing uniform; medal ribbons; cap badges | Often a few years | Strong when specific |
| D8 Objects and setting | Vehicles and registration plates, prams, shop fronts, street furniture, wireless sets | Varies; gives a floor | Moderate |
| D9 Set | Another photograph of the same sitting, occasion or film has a window | Inherited: same sitting exact, same film a few years | As strong as the grouping |
| D10 Postmark, stamp and rate | On a postcard or envelope: the postmark; the stamp's issue and the monarch shown; the postage paid against the rate in force | A day for a clear postmark; a reign or a rate period otherwise | Conclusive for a legible postmark; strong as a floor for a stamp |
| D11 A letter that refers to it | A dated letter that encloses or describes the photograph ([D-DES-008](./DES-008-letters-and-postcards.md), rule M10) | Shortly before the letter's date | Strong when one print fits |

Notes on use:

- **Women's and children's clothing date best.** Older adults dress a decade or more behind the fashion; weight the youngest adult woman most.
- **A floor is firmer than a ceiling.** A style cannot be worn before it exists, but can be worn long after.
- **Best clothes lag less.** Studio portraits and weddings show current fashion; working clothes do not.
- **The print and the sitting are dated separately** (P8). Record `sittingWindow` and, when it differs, `printWindow`.
- **D3 creates a dependency.** A window from a person's age rests on that person's identity. Record it, so the identity is never then confirmed by the window (the circle rule).
- **Widen rather than guess.** When signals conflict, keep the union, flag the conflict, and lower the confidence.

### Combining windows

1. Start from the brief's date limits, if any.
2. Intersect all conclusive and strong windows. If the intersection is empty, there is a conflict: report it and stop.
3. Narrow with moderate windows where they overlap the result. Where a moderate window lies outside it, keep the result and record the disagreement.
4. Give a `best` year only when the window is five years or narrower, or one signal is conclusive.
5. Confidence follows the weakest signal that the final window depends on.

### Who does what

| Step | Done by |
|------|---------|
| Supply the image, the description, the reverse, the print size and the set | Server (`get_asset_dossier`, `get_asset_image`) |
| Look at the image and describe attire, hair, format, objects | The agent's model |
| Research a studio, a uniform, a print format | The agent, using web search in its own client |
| Look up earlier research | Server (`get_reference`) |
| Save the reading and the window | Server (`save_asset_analysis`, `save_reference`) |
| Decide the window is right | You, by accepting an `asset-date` hypothesis |

The server does not call a model. It supplies material and keeps results. This avoids a second set of model credentials on the server and keeps the cost under the control of whoever runs the agent.

### Research results are shared

A studio's trading years apply to every photograph from that studio. They are stored once as a reference, keyed by studio and town, and cited by each photograph's analysis.

| Reference kind | Key | Value |
|----------------|-----|-------|
| `studio` | Normalised name and town | Trading years, addresses by period, mount styles if known, sources |
| `format` | Format name | Years in use in the relevant country, identifying features, sources |
| `fashion` | Garment or style | Years current, identifying features, sources |
| `uniform` | Service and item | Years in use, sources |
| `postal` | Stamp issue, or postage rate and class | Years in use, sources |
| `name-form` | A short form or nickname; optionally the person it belongs to | The full names it can stand for, or the one person it meant in this family ([D-DES-009](./DES-009-names-and-transcription-conventions.md)) |
| `place` | Place text | County and region; nearby towns |

Every reference carries its sources: title, address, date read. A reference with no source is marked as the agent's general knowledge and counts as weak.

The library already names these studios, each a candidate for one piece of research: B A Johnson of Rocester; Scott Galloway of Torquay; Vickery Brothers of Paignton; Alfred McCann of Uttoxeter; the Horace Dudley Studio of West Bromwich; Pearl Photos of Albany, Western Australia; Simon Crouch of Keynsham; and unnamed studios in Ashbourne, Paignton and Newton Abbot.

### The analysis cache

Results of reading one photograph are stored on that photograph in Immich, using asset metadata (`PUT /api/assets/{id}/metadata`): a key and a JSON object per analysis.

| Key | Content |
|-----|---------|
| `curator.transcription` | Text on the front and back, line by line, with who wrote it where known, and the classified items: names, dates, ages, sender, recipient, studio, place |
| `curator.dating` | The window, the signals behind it, sources, and status |
| `curator.scene` | Setting, occasion, indoor or outdoor, objects, anything that identifies the place |
| `curator.faces` | For each face: position in the group, apparent age band, apparent sex, clothing, role (bride, child in arms), quality. Descriptions only, no identities. |
| `curator.physical` | Print size, border, mount, colour process, postcard back, front or reverse, partner asset |

Transcriptions use the uncertainty marks of [D-DES-009](./DES-009-names-and-transcription-conventions.md): `[word?]` for a doubtful reading, `[?]` for an unread word, `[...]` for an unread passage. Text is recorded as written; names are not corrected in the transcription.

**Letters and postcards in Gramps are cached differently**, because Gramps has no keyed data on a media object. Their transcript is a Gramps note on the media and their structured reading is a table row ([D-DES-008](./DES-008-letters-and-postcards.md)). A picture postcard held in Immich uses the keys above for its picture side and a document reading for its message.

**Why on the asset.** The result belongs to the photograph, stays with it if curator's own database is rebuilt, is removed when the photograph is deleted, and is readable by anything that uses the Immich API. Cross-photograph reasoning (evidence, hypotheses) stays in `family_integration`.

**Limits, and how they are handled.**

- Immich cannot search these keys. The server reads them when it builds its in-memory index of assets and faces, which is fast at this size (under two seconds for 348 assets). If the library grows past a few thousand, add an index table that mirrors the window and place.
- The write has not been tested with the target key. If Immich refuses it, the fallback is a table `deduction_asset_analysis (asset_id, kind, value, updated_at)` in `family_integration` with the same content. The tools hide the difference.

**Common envelope**

```json
{
  "schema": "curator.dating/1",
  "status": "proposed",
  "analysedAt": "2026-11-21T16:40:00Z",
  "method": { "agent": "cursor", "model": "…", "promptVersion": "dating-1", "imageView": "preview" },
  "inputs": { "descriptionHash": "…", "reverseAssetId": null },
  "pinned": false,
  "result": {}
}
```

- `status`: `proposed`, `accepted`, or `superseded`. Set to `accepted` when the matching hypothesis is applied.
- `inputs`: what the analysis was based on. If the description changes, or a reverse is paired later, the analysis is stale and is offered for re-reading.
- `pinned`: a person has fixed the value. The agent may not overwrite a pinned analysis.
- `promptVersion`: lets a later, better prompt re-read photographs analysed with an older one.

**Dating result**

```json
{
  "sittingWindow": { "from": 1921, "to": 1927 },
  "printWindow": null,
  "best": 1924,
  "confidence": "normal",
  "signals": [
    {
      "rule": "D6",
      "observation": "Two women in drop-waisted dresses to mid-calf, cloche hats, bobbed hair",
      "window": { "from": 1922, "to": 1929 },
      "strength": "moderate",
      "sources": [{ "title": "…", "url": "…", "accessed": "2026-11-21" }]
    },
    {
      "rule": "D4",
      "observation": "Embossed mount: Scott Galloway, Torquay",
      "window": { "from": 1905, "to": 1927 },
      "strength": "moderate",
      "reference": { "kind": "studio", "key": "scott galloway|torquay" }
    }
  ],
  "conflicts": [],
  "dependsOn": [],
  "notes": "Seaside resort studio; the sitters may have been visitors."
}
```

The values above illustrate the shape. They are not findings.

**Face observations**

```json
{
  "faces": [
    {
      "faceId": "…",
      "position": "front row, second from left",
      "ageBand": { "min": 6, "max": 9 },
      "sex": "F",
      "sexCertainty": "likely",
      "attire": "white pinafore over dark dress",
      "role": null,
      "quality": "clear"
    }
  ],
  "groupNotes": "Children arranged by height, left to right, tallest first"
}
```

Age bands are stated as a range in years, not a label, so the age rule can use them directly. `quality` is `clear`, `usable` or `poor`; the age tolerance widens with poor quality.

### What becomes of an accepted window

| Destination | Action | Condition |
|-------------|--------|-----------|
| The cache | `status` becomes `accepted` | Always |
| Gramps media | Date set as an estimated range, for example "estimated between 1921 and 1927" | Only if the photograph has a Gramps media object and its date is empty |
| Immich capture date | Set to a date inside the window so the timeline orders correctly | Only if you choose this (open question 5 in [D-DES-001](./DES-001-problem-and-approach.md)); the original value is kept in the application record |
| Immich description | A line such as "Dated c. 1921–1927 from dress and studio" appended | Optional, per brief |

### Privacy and research

- Returning an image through a tool sends it to the agent's model provider. This is inherent in using a vision model and is accepted in the brief.
- Outside research is by text: a studio's name and town, a description of a garment, a regimental badge. Photographs from the collection are not uploaded to search services or reverse image search unless the brief allows it.
- Sources are recorded with every finding, so a date can be checked without repeating the search.

## Open questions

- Confirm that the target key can write asset metadata; choose the fallback if not.
- Whether to keep one key per analysis kind, as proposed, or a single `curator.deduction` key. Separate keys let one analysis be replaced without rewriting the others.
- Whether accepted windows should set the Immich capture date, and which day within the window to use (proposed: 1 July of the `best` year, or of the middle year).
- Whether a batch mode is wanted later, in which the server sends images to a model itself. Not proposed now.
