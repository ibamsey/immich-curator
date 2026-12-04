/** Prompt version postcard-transcript/5. Text is the DES-011 user message. */
export const PROMPT_VERSION = "postcard-transcript/5";

export const PROMPT_TEXT = `Transcribe the text on this postcard and estimate its posting date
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
source's precision for partial dates and date bounds.`;
