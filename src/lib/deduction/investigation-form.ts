import type { ScopeBrief } from "@/lib/deduction/types";

export type FamilyFormRow = { surname: string; anchors: string };
export type PlaceFormRow = { name: string; includes: string };
export type CustodianFormRow = {
  container: string;
  keptBy: string;
  annotatedBy: string;
  note: string;
};
export type KnownFormRow = { form: string; person: string };

export type InvestigationFormState = {
  title: string;
  notes: string;
  datesFrom: string;
  datesTo: string;
  families: FamilyFormRow[];
  places: PlaceFormRow[];
  albumIds: string;
  tagValues: string;
  collectionAssetIds: string;
  custodians: CustodianFormRow[];
  correspondenceInclude: boolean;
  documentTags: string;
  knownCorrespondents: string;
  correspondenceKeptBy: string;
  transcripts: string;
  namesTypedBy: string;
  knownForms: KnownFormRow[];
  bareBracket: string;
  trailingQuestionMark: string;
  excludeAssetIds: string;
  excludePersonIds: string;
  maxFacesPerAsset: string;
  livingPeople: string;
  letters: string;
  privatePeople: string;
  externalImageUpload: boolean;
  createTreeRecordsFor: string;
};

const emptyFamily = (): FamilyFormRow => ({ surname: "", anchors: "" });
const emptyPlace = (): PlaceFormRow => ({ name: "", includes: "" });
const emptyCustodian = (): CustodianFormRow => ({
  container: "",
  keptBy: "",
  annotatedBy: "",
  note: "",
});
const emptyKnownForm = (): KnownFormRow => ({ form: "", person: "" });

export function emptyInvestigationForm(): InvestigationFormState {
  return {
    title: "",
    notes: "",
    datesFrom: "",
    datesTo: "",
    families: [emptyFamily()],
    places: [emptyPlace()],
    albumIds: "",
    tagValues: "",
    collectionAssetIds: "",
    custodians: [emptyCustodian()],
    correspondenceInclude: false,
    documentTags: "",
    knownCorrespondents: "",
    correspondenceKeptBy: "",
    transcripts: "",
    namesTypedBy: "",
    knownForms: [emptyKnownForm()],
    bareBracket: "",
    trailingQuestionMark: "",
    excludeAssetIds: "",
    excludePersonIds: "",
    maxFacesPerAsset: "",
    livingPeople: "",
    letters: "",
    privatePeople: "",
    externalImageUpload: false,
    createTreeRecordsFor: "",
  };
}

export function splitList(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function joinList(items?: string[]): string {
  return (items ?? []).join(", ");
}

function yearText(value?: number): string {
  return value == null || !Number.isFinite(value) ? "" : String(value);
}

function parseYear(text: string): number | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  const year = Number.parseInt(trimmed, 10);
  return Number.isFinite(year) ? year : undefined;
}

function withAtLeastOne<T>(rows: T[], empty: () => T): T[] {
  return rows.length > 0 ? rows : [empty()];
}

export function briefToForm(brief: ScopeBrief): InvestigationFormState {
  const names = brief.names ?? {};
  return {
    title: brief.title ?? "",
    notes: brief.notes ?? "",
    datesFrom: yearText(brief.dates?.from),
    datesTo: yearText(brief.dates?.to),
    families: withAtLeastOne(
      (brief.families ?? []).map((family) => ({
        surname: family.surname ?? "",
        anchors: joinList(family.anchors),
      })),
      emptyFamily,
    ),
    places: withAtLeastOne(
      (brief.places ?? []).map((place) => ({
        name: place.name ?? "",
        includes: joinList(place.includes),
      })),
      emptyPlace,
    ),
    albumIds: joinList(brief.collections?.albumIds),
    tagValues: joinList(brief.collections?.tagValues),
    collectionAssetIds: joinList(brief.collections?.assetIds),
    custodians: withAtLeastOne(
      (brief.custodians ?? []).map((custodian) => ({
        container: custodian.container ?? "",
        keptBy: custodian.keptBy ?? "",
        annotatedBy: custodian.annotatedBy ?? "",
        note: custodian.note ?? "",
      })),
      emptyCustodian,
    ),
    correspondenceInclude: Boolean(brief.correspondence?.include),
    documentTags: joinList(brief.correspondence?.documentTags),
    knownCorrespondents: joinList(brief.correspondence?.knownCorrespondents),
    correspondenceKeptBy: brief.correspondence?.keptBy ?? "",
    transcripts: brief.correspondence?.transcripts ?? "",
    namesTypedBy: names.typedBy ?? "",
    knownForms: withAtLeastOne(
      (names.knownForms ?? []).map((row) => ({
        form: row.form ?? "",
        person: row.person ?? "",
      })),
      emptyKnownForm,
    ),
    bareBracket: names.bareBracket ?? "",
    trailingQuestionMark: names.trailingQuestionMark ?? "",
    excludeAssetIds: joinList(brief.exclude?.assetIds),
    excludePersonIds: joinList(brief.exclude?.personIds),
    maxFacesPerAsset:
      brief.exclude?.maxFacesPerAsset == null
        ? ""
        : String(brief.exclude.maxFacesPerAsset),
    livingPeople: brief.policy?.livingPeople ?? "",
    letters: brief.policy?.letters ?? "",
    privatePeople: brief.policy?.privatePeople ?? "",
    externalImageUpload: Boolean(brief.policy?.externalImageUpload),
    createTreeRecordsFor: brief.policy?.createTreeRecordsFor ?? "",
  };
}

export function formToBrief(form: InvestigationFormState): ScopeBrief {
  const title = form.title.trim();
  const brief: ScopeBrief = { title };

  const families = form.families
    .map((row) => {
      const surname = row.surname.trim();
      if (!surname) return null;
      const anchors = splitList(row.anchors);
      return anchors.length > 0 ? { surname, anchors } : { surname };
    })
    .filter((row): row is { surname: string; anchors?: string[] } => row != null);
  if (families.length > 0) brief.families = families;

  const places = form.places
    .map((row) => {
      const name = row.name.trim();
      if (!name) return null;
      const includes = splitList(row.includes);
      return includes.length > 0 ? { name, includes } : { name };
    })
    .filter((row): row is { name: string; includes?: string[] } => row != null);
  if (places.length > 0) brief.places = places;

  const from = parseYear(form.datesFrom);
  const to = parseYear(form.datesTo);
  if (from != null || to != null) {
    brief.dates = { ...(from != null ? { from } : {}), ...(to != null ? { to } : {}) };
  }

  const albumIds = splitList(form.albumIds);
  const tagValues = splitList(form.tagValues);
  const assetIds = splitList(form.collectionAssetIds);
  if (albumIds.length > 0 || tagValues.length > 0 || assetIds.length > 0) {
    brief.collections = {
      ...(albumIds.length > 0 ? { albumIds } : {}),
      ...(tagValues.length > 0 ? { tagValues } : {}),
      ...(assetIds.length > 0 ? { assetIds } : {}),
    };
  }

  const custodians = form.custodians
    .map((row) => {
      const container = row.container.trim();
      if (!container) return null;
      return {
        container,
        ...(row.keptBy.trim() ? { keptBy: row.keptBy.trim() } : {}),
        ...(row.annotatedBy.trim() ? { annotatedBy: row.annotatedBy.trim() } : {}),
        ...(row.note.trim() ? { note: row.note.trim() } : {}),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row != null);
  if (custodians.length > 0) brief.custodians = custodians;

  const documentTags = splitList(form.documentTags);
  const knownCorrespondents = splitList(form.knownCorrespondents);
  const correspondenceKeptBy = form.correspondenceKeptBy.trim();
  const transcripts = form.transcripts.trim();
  if (
    form.correspondenceInclude ||
    documentTags.length > 0 ||
    knownCorrespondents.length > 0 ||
    correspondenceKeptBy ||
    transcripts
  ) {
    brief.correspondence = {
      ...(form.correspondenceInclude ? { include: true } : {}),
      ...(documentTags.length > 0 ? { documentTags } : {}),
      ...(knownCorrespondents.length > 0 ? { knownCorrespondents } : {}),
      ...(correspondenceKeptBy ? { keptBy: correspondenceKeptBy } : {}),
      ...(transcripts ? { transcripts } : {}),
    };
  }

  const knownForms = form.knownForms
    .map((row) => {
      const formText = row.form.trim();
      const person = row.person.trim();
      if (!formText || !person) return null;
      return { form: formText, person };
    })
    .filter((row): row is { form: string; person: string } => row != null);
  const typedBy = form.namesTypedBy.trim();
  const bareBracket = form.bareBracket.trim();
  const trailingQuestionMark = form.trailingQuestionMark.trim();
  if (typedBy || knownForms.length > 0 || bareBracket || trailingQuestionMark) {
    brief.names = {
      ...(typedBy ? { typedBy } : {}),
      ...(knownForms.length > 0 ? { knownForms } : {}),
      ...(bareBracket === "nickname" ||
      bareBracket === "maiden" ||
      bareBracket === "uncertain" ||
      bareBracket === "flag"
        ? { bareBracket }
        : {}),
      ...(trailingQuestionMark === "identity" ||
      trailingQuestionMark === "spelling" ||
      trailingQuestionMark === "flag"
        ? { trailingQuestionMark }
        : {}),
    };
  }

  const excludeAssetIds = splitList(form.excludeAssetIds);
  const excludePersonIds = splitList(form.excludePersonIds);
  const maxFaces = form.maxFacesPerAsset.trim()
    ? Number.parseInt(form.maxFacesPerAsset.trim(), 10)
    : undefined;
  if (
    excludeAssetIds.length > 0 ||
    excludePersonIds.length > 0 ||
    (maxFaces != null && Number.isFinite(maxFaces))
  ) {
    brief.exclude = {
      ...(excludeAssetIds.length > 0 ? { assetIds: excludeAssetIds } : {}),
      ...(excludePersonIds.length > 0 ? { personIds: excludePersonIds } : {}),
      ...(maxFaces != null && Number.isFinite(maxFaces)
        ? { maxFacesPerAsset: maxFaces }
        : {}),
    };
  }

  const livingPeople = form.livingPeople.trim();
  const letters = form.letters.trim();
  const privatePeople = form.privatePeople.trim();
  const createTreeRecordsFor = form.createTreeRecordsFor.trim();
  if (
    livingPeople ||
    letters ||
    privatePeople ||
    form.externalImageUpload ||
    createTreeRecordsFor
  ) {
    brief.policy = {
      ...(livingPeople ? { livingPeople } : {}),
      ...(letters ? { letters } : {}),
      ...(privatePeople ? { privatePeople } : {}),
      ...(form.externalImageUpload ? { externalImageUpload: true } : {}),
      ...(createTreeRecordsFor ? { createTreeRecordsFor } : {}),
    };
  }

  const notes = form.notes.trim();
  if (notes) brief.notes = notes;

  return brief;
}

export function addEmptyFamily(form: InvestigationFormState): InvestigationFormState {
  return { ...form, families: [...form.families, emptyFamily()] };
}

export function addEmptyPlace(form: InvestigationFormState): InvestigationFormState {
  return { ...form, places: [...form.places, emptyPlace()] };
}

export function addEmptyCustodian(form: InvestigationFormState): InvestigationFormState {
  return { ...form, custodians: [...form.custodians, emptyCustodian()] };
}

export function addEmptyKnownForm(form: InvestigationFormState): InvestigationFormState {
  return { ...form, knownForms: [...form.knownForms, emptyKnownForm()] };
}

export function investigationDateLabel(brief: ScopeBrief): string | null {
  const from = brief.dates?.from;
  const to = brief.dates?.to;
  if (from == null && to == null) return null;
  if (from != null && to != null) return `${from}–${to}`;
  if (from != null) return `from ${from}`;
  return `to ${to}`;
}

export function notesPreview(notes: string | undefined, max = 140): string | null {
  const text = notes?.trim();
  if (!text) return null;
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}
