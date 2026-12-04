# G-US-001: Building out a person’s record

## Narrative

Ian the curator has found some new records including photos and letters. He imports the first photo into Immich, which matches one face while one is unknown. Ian has read the letter, and through this has identified the unknown person. The letter has an address and a date. Ian creates the new person using the unknown face in the photo. Using curator, he can see the new person is not linked to Gramps, and the existing person is linked. Ian uses curator to link to Gramps. When a Gramps person already exists, he links the Immich person to that record. Otherwise the system creates a person record in Gramps. Either way the records share system ids. Ian navigates to Gramps and uses the media functions. He uploads a scan of the letter to Gramps. He fills out the date metadata based on the letter’s date. He also creates a Place record based on the address from the letter and links it to the letter (stored as media). The letter refers to another person and gives the name. This person is David, the brother of the new person added in Immich (synced to Gramps). Ian uses Gramps to create a new person and the family-tree functions to establish their relationship. A second photo is scanned into Immich, and the rear of the photo has a note “David”. Ian opens the photo and selects the unknown name field, which allows a search of people in Immich and in Gramps. When David already exists in both systems but the records are not linked, the list offers one combined row with icons for both. Ian selects that row. The system assigns the face to the existing Immich person, creates the link to the existing Gramps person, and attaches the photo. When David exists only in Gramps, Ian selects that Gramps record. The system creates the Immich person, the link, and the media attachment, and shows the name with icons for both records. Later, Ian identifies the photo is of a different, unrelated David. He navigates to the image showing David. He uses the link controls to disconnect the Immich person from the Gramps person. In doing so, curator disconnects the media from the first David record in Gramps. Ian now uses curator to create a new person in Gramps based on the Immich person (the other David). In doing so, curator creates the person in Gramps and links the media where the face was identified.

## Stories

**Ian (see who is already in the tree)**  
As **Ian**, I want curator to show whether an Immich person is linked to a Gramps person, so that I do not create a second genealogy record for someone already in the tree.

**Ian (new person from a photo)**  
As **Ian**, I want to create a Gramps person from an Immich person who has no Gramps link, so that the two records share system ids and I can continue the genealogy in Gramps.

**Ian (link two existing people)**  
As **Ian**, I want to link an Immich person to a Gramps person who already exists, so that I do not create a second genealogy record when both catalogues already have them.

**Ian (evidence that is not a photo)**  
As **Ian**, I want to add a letter scan, its date, and a place in Gramps and attach the letter to that place, so that the written evidence stays in the tree without being copied into Immich.

**Ian (relative named only in the letter)**  
As **Ian**, I want to create a person and a family relationship in Gramps with no Immich person yet, so that David exists in the tree before any photo of him is scanned.

**Ian (name a face from either system)**  
As **Ian**, I want the unknown-face name field to search people in Immich and in Gramps, so that I can choose the Gramps David and have curator create the Immich person, the link, and the media attachment together.

**Ian (name a face when both records exist)**  
As **Ian**, I want an unknown face of a person who already exists in both catalogues, but is not linked, to be assigned to the existing Immich person and linked to the existing Gramps person, so that neither catalogue gains a duplicate.

**Ian (wrong person)**  
As **Ian**, I want to disconnect an Immich person from a Gramps person and have that photo leave the Gramps person, so that the first David is not left with someone else’s picture.

**Ian (the other David)**  
As **Ian**, I want to create a new Gramps person from the Immich person who was just unlinked, and attach the photo where the face was identified, so that the second David has his own record and his own media.

## Acceptance criteria

- [ ] Curator shows whether each Immich person is linked to Gramps.
- [ ] From an unlinked Immich person, Ian can create a Gramps person; the two stay linked by system ids. On the people grid the action is the Gramps tree with a plus. `(aka …)` becomes the nickname, `(nee …)` is a woman with that birth surname and the other surname as a married name, and a name containing `?` is not added.
- [ ] From an unlinked Immich person, Ian can link to an existing Gramps person. Neither person record is created again.
- [ ] When an unknown face matches one unlinked Immich person and one unlinked Gramps person of the same name, choosing that combined row assigns the face, creates the link, and attaches the photo. No new person is created.
- [ ] Ian can upload a letter into Gramps, set its date from the letter, create a Place from the address, and link the letter media to that place. The letter is not copied into Immich.
- [ ] Ian can create a Gramps person and a family relationship with no Immich link.
- [ ] Naming an unknown face searches Immich people and Gramps people. Choosing a Gramps-only person creates the Immich person, the link, and attaches that photo in Gramps.
- [ ] Disconnecting the link removes that photo from the Gramps person and leaves both person records in place.
- [ ] From the remaining Immich person, Ian can create a new Gramps person and attach the photo where the face was identified.
- [ ] Immich photo files are not duplicated into Gramps storage. Gramps media for those photos refers to the Immich files.

## Notes

- Not in this story (later stories if needed): Geoff naming faces in Immich or Reviewer; setting a genealogy date or description on an **Immich-backed** photo inside Gramps (the date in this narrative is on the letter uploaded to Gramps); attaching every existing photo of a person when the link is first made (this story attaches the photo in hand).
- Use cases: [G-UC-001](../../use-cases/gramps-integration/UC-001-show-person-link-status.md)–[G-UC-007](../../use-cases/gramps-integration/UC-007-link-existing-immich-and-gramps-people.md).
- Design: [G-DES-001](../../designs/gramps-integration/DES-001-person-link-and-face-assign.md), [G-DES-002](../../designs/gramps-integration/DES-002-media-reference-and-metadata.md), [G-DES-003](../../designs/gramps-integration/DES-003-family-postgres-and-gramps-api.md).
- ADR: [0007](../../adr/0007-gramps-immich-integration.md).
