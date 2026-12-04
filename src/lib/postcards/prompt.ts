/** Prompt version postcard-transcript/2. Text is the DES-011 user message. */
export const PROMPT_VERSION = "postcard-transcript/2";

export const PROMPT_TEXT = `Transcribe the handwriting on this postcard and estimate its posting date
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

RETURN THESE SECTIONS

Message
Address
Other handwriting
Postmark — visible text, likely role, and partial date if readable
Stamp — visible features, identification or candidates, and lookup source
Posting date — exact date, range, “on or after” date, partial date, or unknown
Date basis — evidence used, earliest and latest bounds where supported
Review notes — uncertain orientation, missing text, or conflicting evidence

Use “Not present” for absent content and “Unreadable” for visible content
that cannot be read. Use YYYY-MM-DD for complete dates and preserve the
source's precision for partial dates and date bounds.`;
