export const GRAMPS_LINKS_CHANGED = "gramps-links-changed";

export function notifyGrampsLinksChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(GRAMPS_LINKS_CHANGED));
}
