# R-US-001: Geoff reviews photos in Reviewer

## Narrative

Geoff opens Reviewer (not Immich, not Curator). He picks an album, selects a photo, and sees a large view. Beside the image are a description, a list of people, and comments. He clicks the description to edit; it saves itself. He adds a comment in the empty row at the bottom of the list. He clicks a person’s name and sees their face highlighted on the photo; he clicks a face and sees that person highlighted in the list. Where a face is unknown, he clicks Unknown and types a name. Left and right move to the previous and next photos in the album.

## Stories

**Geoff (select)**  
As **Geoff**, I want to pick a photo from an album with large thumbnails, so that I can find the picture I mean without learning Curator or Immich.

**Geoff (view)**  
As **Geoff**, I want a large photo with previous/next controls, so that I can work through an album one picture at a time.

**Geoff (description)**  
As **Geoff**, I want to click the description and have my words save automatically, so that I do not hunt for a Save button.

**Geoff (people)**  
As **Geoff**, I want a list of people next to the photo, and I want clicking a name or a face to highlight the other, so that I can tell who is who. When a face is unknown, I want to name it in place.

**Geoff (comments)**  
As **Geoff**, I want a list of comments with an empty line ready to type, so that I can add a note without extra steps. My comments should appear as me in Immich.

## Acceptance criteria

- [ ] Reviewer has its own menu and layout; no links to Curator Explore, People, Albums, Duplicates, Locations, or Admin.
- [ ] Geoff can choose an album and select a photo from a large thumbnail grid.
- [ ] Selecting a photo opens a larger view with description, people, and comments beside the image.
- [ ] Description is click-to-edit and autosaves (blur).
- [ ] Comments show oldest first, with an empty compose row always ready; posts are attributed to the library owner (target) in Immich.
- [ ] People are listed by name; selecting a face highlights the person in the list and vice versa.
- [ ] Clicking an unknown face (or Unknown in the list) enters name-assign mode (search or create a person).
- [ ] Left/right controls (and arrow keys) move to the previous/next photo in the current album.
- [ ] Reviewer is reached at `/reviewer` (and via `reviewer.bamsey.uk` / `reviewer.local` landing on that prefix).
- [ ] Public Reviewer requires Google sign-in; LAN (`reviewer.local` or `:3000/reviewer`) does not.

## Notes

- Channel: **Reviewer** SPA. Immich remains the system of record ([ADR-0001](../../adr/0001-server-side-immich-api.md)).
- Curator identification story for Geoff-in-Immich remains [US-001](../US-001-geoff-knows-ian-catalogs.md) / [UC-002](../../use-cases/UC-002-geoff-edit-description-and-name-faces.md); those files stay in the Curator tree.
- Use case: [R-UC-001](../../use-cases/reviewer/UC-001-select-view-edit-photo.md)
- Design: [R-DES-001](../../designs/reviewer/DES-001-reviewer-shell-and-review.md)
