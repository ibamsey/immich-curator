# DES-011: Postcard transcription and Gramps storage

**Traces to:** [DES-010](./DES-010-postcard-pair-presentation.md), [D-DES-008](./deduction/DES-008-letters-and-postcards.md)  
**Status:** Draft

A postcard is two Immich files paired by filename. An external batch reads the message side. When that reading contains a transcript, Gramps stores the message side once: one media record pointing at the Immich file, one Transcript note, and one source. The picture side stays in Immich and is not a Gramps media object.

```mermaid
flowchart TD
    A["Prepare the message side"] --> B["Submit Terra batch"]
    B --> C["Match results by request ID"]
    C --> D{"Transcript text?"}
    D -->|Yes| E["Create or update Gramps media, note, and source"]
    D -->|No readable text| H["Leave the card in Immich only"]
    D -->|Uncertain reading| F["Submit Sol batch"]
    D -->|Request failed| G["Retry that card"]
    F --> E
```

## Goals

- Transcribe the message side of each Immich postcard pair with an external batch.
- When the result contains transcript text, add that side to Gramps as a media reference, a Transcript note, and a source.
- Put the card's own date on the media record when the transcript supports one, so dated cards can be ordered.
- Run the import again without creating a second copy of the same card.

## Non-goals

- A Gramps media object for the picture side.
- Copying image bytes into Gramps. The media path points at the Immich file.
- A Correspondence event, a citation, or links to people. Those wait until a person in the tree is identified.
- Using the scan timestamp as the date of the card. That timestamp stays in Immich.
- Pairing, stacking, or retagging the Immich assets. Pairing is the filename contract in [DES-010](./DES-010-postcard-pair-presentation.md).

## The postcard in Immich

Both sides share one timestamp. The side letter is the only difference.

```text
card_YYYY-MM-DD_HH-mm-ss_f.jpg    picture
card_YYYY-MM-DD_HH-mm-ss_r.jpg    message
```

The batch reads `_r`. A picture side is sent only when that side itself has writing to transcribe; it is then a separate request, and a transcript for it follows the same storage rule under its own side. Immich tags such as `postcard` and `postcard message` stay in Immich. Gramps does not read them.

The pair id is the shared `YYYY-MM-DD_HH-mm-ss`. Swapping `_r` for `_f` recovers the picture file. Gramps stores that pair id on the source so the picture can be found without a second media record.

## Transcription

Submit one prepared message image per request. Group the requests into an OpenAI Batch job. Use `gpt-6.1-terra` for the first pass and a separate `gpt-6.2-sol` batch for cards that need a second reading.

### Prepare

- Keep the Immich pair id. It is the stable id of the card.
- Make an upright copy of the message side and crop away the blank scanner area. Keep the handwriting, any printed caption, the address, the stamp, and the postmark. The prompt reads all of them, including marks rotated relative to the writing.
- Store the prepared image privately and generate a signed HTTPS URL valid for the full 24-hour batch window plus a buffer. For a small collection with no image host, embed the image as a Base64 data URL.
- Check the JSONL size before upload. Each batch supports up to 200 MB and 50,000 requests. Use one model per input file. [Batch API guide](https://developers.openai.com/api/docs/guides/batch)

### Submit

Write one JSONL line per image. Include `method: "POST"`, `url: "/v1/responses"`, a unique `custom_id`, and a request body containing the model, the versioned prompt, and the prepared image.

| Field | Example |
|---|---|
| Pair id | `2026-12-01_18-42-54` |
| Request ID | `2026-12-01_18-42-54-r-pass1-a1` |
| First-pass model | `gpt-6.1-terra` |
| Image | Signed HTTPS URL for the prepared message side |
| Output | Message, Attribution, Address, Other handwriting, Postmark, Location, Stamp, Posting date, Date basis, Review notes |

Use the same prompt throughout a pass. The current prompt is `postcard-transcript/5`, verbatim, as the user message. The prepared image is the only other input. `postcard-transcript/4` did not tell the reader to use printed text on the message side that describes the place. A card already stored is not sent again for that change. A card that is submitted again is read with the current prompt, and that reading replaces the stored note.

```text
Transcribe the text on this postcard and estimate its posting date
from the postal evidence.

HANDWRITING AND ORIENTATION

Inspect the whole image before transcribing. Determine the reading direction
of the message, address, signature, and margin notes independently. Check
for writing rotated 90 degrees clockwise, 90 degrees anticlockwise, or
180 degrees. Follow the handwriting across printed dividers and check
the edges and corners for continuations.

Transcribe each passage once, in its likely reading order. Preserve the
original spelling, abbreviations, and line breaks where legible. Mark
tentative readings as [word?], unreadable text as [illegible], and text
lost at the image edge as [cut off]. Include handwritten dates as written.
Flag any passage whose orientation or reading order remains unclear.

THE MESSAGE SIDE

This image is the back of the card, the message side. Read every passage
on it. Handwriting and printed text both count. A card often prints a
title or a few lines describing the place in the picture, beside the
writing or under a heading. Read that text. Use it to complete the fields
it supplies. Do not skip it because it is printed.

Put the handwritten message in Message. Put a printed caption or place
description there too, after the handwriting.

POSTMARK, STAMP, AND POSTING DATE

Inspect the postmark and stamp separately. They may overlap or be rotated
relative to both the message and address. Transcribe the visible postmark
characters, including the place and any readable day, month, or year.
Record incomplete dates as seen. Leave missing digits unresolved. If there
are several marks, distinguish the likely dispatch cancellation from any
transit or arrival marks and say when the distinction is unclear.

Use a clearly readable dispatch date as the posting date. If it is only
partly readable, report the partial date and any bounds the evidence
supports. For example, a readable “12 MAY” with no year should remain
“12 May, year unknown” unless other evidence supports a year.

If the dispatch date is unresolved, describe the stamp's visible
denomination, inscriptions, portrait or motif, and distinctive design
features. If a catalogue lookup tool is available, use it to check
candidate matches. Record the catalogue entry, source URL, and verified
issue date. If several issues share the visible design, list the plausible
matches and explain what prevents a firm identification. If lookup is
unavailable, mark it as needed and leave the issue date unverified.

A verified issue date for a securely identified stamp tied to the mailing
can give an earliest plausible posting date. The end of a print run,
period of sale, or typical use does not establish the latest posting date.
Leave either date bound unknown when unsupported. Keep any handwritten
date separate and flag conflicts between the evidence.

ATTRIBUTION

List the people the card is from. Use the sign-off and any names that sign
the message. Exclude the people the card is addressed to. The address block
is not attribution.

A sign-off often names several people. Keep each name as written, including
truncated names, initials, and pet names. Mark a tentative name as [Name?].
Do not expand a short name into a full name. One person per line. If nobody
signs the card, write "Not present".

LOCATION

Say where the card was sent from. Prefer the place on the dispatch postmark.
Text on the message side that describes the place also completes Location:
a printed title or caption, or the writer naming where they are, such as
"writing from Torquay". Use that place when the dispatch postmark does not
give one. When the postmark and the description name different places, keep
the postmark place in Location and keep the description in the message.

Do not use the address the card is sent to. Do not use a transit or arrival
mark as the place of sending.

Keep the place as written. Do not add a county or country that is not
written. Mark a tentative place as [Place?]. If the place of sending cannot
be read and the message side does not describe one, write "Not present".

RETURN THESE SECTIONS

Message
Attribution — people the card is from, one name per line, excluding addressees
Address
Other handwriting
Postmark — visible text, likely role, and partial date if readable
Location — where the card was sent from, as written, or Not present
Stamp — visible features, identification or candidates, and lookup source
Posting date — exact date, range, “on or after” date, partial date, or unknown
Date basis — evidence used, earliest and latest bounds where supported
Review notes — uncertain orientation, missing text, or conflicting evidence

Use “Not present” for absent content and “Unreadable” for visible content
that cannot be read. Use YYYY-MM-DD for complete dates and preserve the
source's precision for partial dates and date bounds.
```

Upload the JSONL through the Files API with `purpose: "batch"`. Use the returned file ID as the batch's `input_file_id`, set `endpoint: "/v1/responses"`, and set `completion_window: "24h"`. Record the batch ID and map each request ID to its pair id, side, image version, prompt version, and attempt. [Batch API guide](https://developers.openai.com/api/docs/guides/batch) · [Images and vision guide](https://developers.openai.com/api/docs/guides/images-vision)

### Import

When the batch reaches a terminal status, read the output and error files. Match each line by `custom_id`, because output order can differ from submission order. Validate each response. Store each attempt once, outside Gramps, so running the import again is safe.

A line that is only a markdown fence, such as `` ```text ``, is dropped when the reply is split into sections. The text inside the fence is kept. The stored note does not contain the fence. Reading an older note drops the same lines, so the panel shows the text without a rewrite of every card.

A result counts as a transcription when Message, Address, Other handwriting, Postmark, or Stamp contains text other than `Not present` or `Unreadable`. A section that is only `[illegible]` or `[cut off]`, and a failed request, do not. Attribution, Location, Posting date, Date basis, and Review notes never count on their own. Keep the successful results. Requeue expired requests and temporary failures, and generate a fresh image URL when the old one has lapsed.

Send a card with unclear names, addresses, dates, or substantial gaps to Sol. Submit the full message side and, where it helps, a close-up. Keep both attempts. When Sol returns text, that text replaces the note. Disagreements on names, dates, and places stay flagged for review. [Batch API guide](https://developers.openai.com/api/docs/guides/batch)

### From Explore

When one or more Explore tiles are ticked, Bulk actions includes **Transcribe postcards**. A ticked picture is resolved to its `_r` file. The action does not send a card that already counts as a transcription, or a card whose latest attempt is still `submitted`. Failed, expired, and completed-but-empty attempts can be sent.

**Send as a batch** is the Batch API above. **Read one at a time** is one Responses API call per card, and Gramps is written as each card returns. Either way the request id, prompt version, and attempt row are the same as the command-line submit.

## Gramps storage

Write to Gramps only after a result counts as a transcription. A card with no transcript stays in Immich.

Create three records, or update them when the pair id is already stored.

### Media

One media object, for the message side only.

| Field | Value |
|---|---|
| `path` | `immich/…` relative path of the `_r` file inside the target library |
| `mime` | The asset's MIME type |
| `desc` | `Message` |
| `date` | The posting date, when that section is a complete `YYYY-MM-DD`. Otherwise empty |
| `note_list` | The transcript note |
| `tag_list` | `Postcard message` |

The picture file is not given a media object, and it is not added to the source gallery.

### Note

One note. The message media and the source both hold its handle.

| Field | Value |
|---|---|
| `type` | Transcript. `value` `3`, `string` empty |
| `format` | `1`, so line breaks are kept |
| `text.string` | The transcript, as written |
| `text.tags` | Empty |

The first line states the status. The rest is the model's ten sections, unchanged, including `Not present` and `Unreadable`. A note stored before Attribution or Location was added has no such heading; reading it back leaves that section `Not present`. Handwritten dates stay in the section where they were written. The postmark and the stamp are their own sections. Spelling is not normalised.

```text
Transcript: draft (external, 2026-12-02)

Message
Dear Lil,
Just a line to say we got home safe ...

Attribution
Fred
Mum

Address
14 Station Road
Paignton

Other handwriting
Not present

Postmark
TORQUAY 12 MAY

Location
Torquay

Stamp
Unreadable

Posting date
12 May, year unknown

Date basis
Dispatch postmark, year not readable

Review notes
Not present
```

The text above shows the form only. A later reading replaces `text.string` and the status line. It does not add a second note. Review notes are part of this transcript. They are not a separate Gramps note.

### Source

One source per card. This Gramps version has no type field and no date field on a source, so the kind is a tag and the pair id is the abbreviation.

| Field | Value |
|---|---|
| `title` | `Postcard` until the writer, recipient, and date are known, then `Postcard, Ned to Lil, 3 March 1931` |
| `abbrev` | The pair id, `2026-12-01_18-42-54` |
| `tag_list` | `Postcard` |
| `media_list` | One `MediaRef` whose `ref` is the message media handle |
| `note_list` | The transcript note |

### Date

The media date is set only when the Posting date section is a complete `YYYY-MM-DD`. A partial date, a range, an "on or after" date, or `unknown` stays in the note and leaves the media date empty. A later reading replaces the media date when the new posting date is also complete.

### Left for later

This step does not create a citation or an event. A person's timeline is made of events, and a source cannot sit on it. When the writer or recipient is a person in the tree, add one event of custom type `Correspondence` with this same date, the address as its place, both people as participants, and one citation of this source. Until then, the media date is what orders the card.

### Running the import again

Look up the source by `abbrev`. When it exists, replace the note text and the media date from the latest transcription. Do not create a second media object, note, or source for the same pair id.

Explore and the Reviewer read that note back by the pair id. A stored transcript puts a text icon on the tile, shows the message section while the pointer is on the writing, and lists every section in the side panel when the card is selected.

Agents read the same note through the MCP tool `get_postcard_transcript`. Pass Immich asset ids of either side, or pair ids. Each card returns `transcribed` and `sections`. `transcribed` follows the import rule: readable text in the message, address, other handwriting, postmark, or stamp. The ten fields, including attribution and location, are in `sections`. Location is where the card was sent from. A card with no stored transcript has `transcribed` false and `sections` null. The Gramps note is the reading the tool returns. A completed attempt supplies the fields when that note has not been written yet.

`update_postcard_transcript` is the curator save for an agent. It names the sections to replace and leaves the others. A blank section is stored as `Not present`. The status line stays as it was, and a changed posting date updates the media date by the same rule as the panel. The tool does not create a note and does not submit the card again. A pair with no stored transcript is returned unchanged, with an error.

`get_postcard_location` reads only where the card was sent from. Each card returns `location` and `known`. `known` is true when a place of sending was recorded. The address the card was sent to is not this field. `update_postcard_location` replaces that place and leaves every other section as it was. A blank place is stored as `Not present`. A pair with no stored transcript is returned unchanged, with an error.

Each section in that panel is read-only text, shown in full. Clicking a section opens an editor tall enough for that text. Leaving the field saves the note and returns it to text. There is no save button. A blank field is stored as `Not present`. The status line on the note stays as it was. When the posting date changes, the media date is replaced if the new value is a complete `YYYY-MM-DD`, and cleared otherwise. The tile hover uses the saved message.

## Pilot

Run the same 20 cards through both models. Include clear handwriting, faint pencil, writing rotated on the card, margin notes, and lines cut off by the image edge. Record billed tokens, check names and dates against the scans, and count cards that still need review. Compare the cost per usable transcript for the two-pass setup and for Sol on every card.

The planning estimate is **US$2.15 per 1,000 postcard backs**, assuming a 15% second-pass rate and 1,800 input plus 300 billed output tokens per request. This covers the transcription API only. The pilot measures the token usage and the second-pass rate for this collection. [API pricing](https://developers.openai.com/api/docs/pricing)

## Open questions

- None. A picture side that carries its own writing is a separate request and, if it transcribes, its own message-style record. It is still not a gallery companion of the `_r` record.
