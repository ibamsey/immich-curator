# US-004: Review suspected duplicate photos

## Narrative

Ian opens immich-curator to see groups of photos Immich flagged as possible duplicates. Each copy shows its description and its faces, so he can see which file holds the caption and the names. One photo in the group is the one he is keeping, and he can switch that. On the other copies the card says what, if anything, will be copied onto the kept photo before that file is deleted.

## Acceptance criteria

- [ ] Main navigation includes **Duplicates**.
- [ ] The Duplicates view lists groups from Immich duplicate detection. Each copy shows a thumbnail with face boxes and names, the description (or that there is none), and the face names as text.
- [ ] One photo is marked as the kept photo, and Ian can choose a different copy to keep. That card has no delete control. The group heading names the kept file.
- [ ] Each other card lists the details that will be copied onto the kept photo, or says that nothing will be copied. The button is **Copy onto the kept photo, then delete this file** or **Delete this file**. Confirm names both files (no `window.confirm`) and goes through the curator API.
- [ ] The copy writes description, named faces, catalogue tags, album membership, favourite, and a missing location onto the kept photo. Import tags and the scan clock are not copied.
- [ ] Immich API calls remain server-side only ([ADR-0001](../adr/0001-server-side-immich-api.md)).

**Use case:** [UC-016](../use-cases/UC-016-browse-and-delete-duplicates.md) (not to be confused with People → Duplicates / [UC-017](../use-cases/UC-017-reconcile-similar-person-names.md)).  
**Design:** [DES-009](../designs/DES-009-duplicate-metadata-merge.md)
