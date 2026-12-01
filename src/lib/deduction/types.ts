import type {
  NameConventionOptions,
  ParsedPersonName,
} from "@/lib/people/parse-person-name";

export type AssetState = "all-named" | "partly-named" | "none-named" | "no-faces";

export type IndexedFace = {
  faceId: string;
  assetId: string;
  personId: string | null;
  personName: string | null;
  unnamedCluster: boolean;
  source: "ml" | "manual";
  box: { x1: number; y1: number; x2: number; y2: number };
  imageWidth: number;
  imageHeight: number;
  widthPx: number;
};

export type IndexedAsset = {
  assetId: string;
  fileName: string;
  description: string;
  tags: string[];
  albumIds: string[];
  widthPx: number | null;
  heightPx: number | null;
  printWidthMm: number | null;
  printHeightMm: number | null;
  fileCreatedAt: string;
  scanSession: string;
  scanPosition: number;
  faceIds: string[];
  state: AssetState;
};

export type IndexedImmichPerson = {
  id: string;
  name: string;
  parsed: ParsedPersonName;
  named: boolean;
  isHidden: boolean;
  birthDate: string | null;
  faceCount: number;
  treeHandle: string | null;
  treeGrampsId: string | null;
};

export type IndexedTreePerson = {
  handle: string;
  grampsId: string;
  displayName: string;
  given: string[];
  surname: string | null;
  otherSurnames: string[];
  sex: "M" | "F" | "U";
  birthYear: number | null;
  deathYear: number | null;
  private: boolean;
  placeNames: string[];
  familyHandles: string[];
  parentFamilyHandles: string[];
  eventHandles: string[];
};

export type IndexedFamily = {
  handle: string;
  fatherHandle: string | null;
  motherHandle: string | null;
  childHandles: string[];
  marriageYear: number | null;
  marriagePlace: string | null;
};

export type IndexedEvent = {
  handle: string;
  type: string;
  year: number | null;
  place: string | null;
  participantHandles: string[];
};

export type ScopeBrief = {
  title: string;
  families?: Array<{ surname: string; anchors?: string[] }>;
  places?: Array<{ name: string; includes?: string[] }>;
  dates?: { from?: number; to?: number };
  collections?: { albumIds?: string[]; tagValues?: string[]; assetIds?: string[] };
  custodians?: Array<{
    container: string;
    keptBy?: string;
    annotatedBy?: string;
    note?: string;
  }>;
  correspondence?: {
    include?: boolean;
    documentTags?: string[];
    knownCorrespondents?: string[];
    keptBy?: string;
    transcripts?: string;
  };
  names?: NameConventionOptions & {
    typedBy?: string;
    knownForms?: Array<{ form: string; person: string }>;
  };
  exclude?: { assetIds?: string[]; personIds?: string[]; maxFacesPerAsset?: number };
  policy?: {
    livingPeople?: string;
    letters?: string;
    privatePeople?: string;
    externalImageUpload?: boolean;
    createTreeRecordsFor?: string;
  };
  notes?: string;
};

export type InvestigationRecord = {
  id: string;
  ref: string;
  title: string;
  brief: ScopeBrief;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  evidenceCount: number;
  hypothesisCount: number;
  questionCount: number;
};

export type ScopeSelection = {
  assetIds: Set<string>;
  faceIds: Set<string>;
  immichPersonIds: Set<string>;
  treeHandles: Set<string>;
  familyHandles: Set<string>;
};

export type DeductionSnapshot = {
  indexedAt: string;
  assets: Map<string, IndexedAsset>;
  faces: Map<string, IndexedFace>;
  immichPeople: Map<string, IndexedImmichPerson>;
  treePeople: Map<string, IndexedTreePerson>;
  treeByGrampsId: Map<string, string>;
  families: Map<string, IndexedFamily>;
  events: Map<string, IndexedEvent>;
  linksByImmich: Map<string, { handle: string; grampsId: string }>;
  linksByHandle: Map<string, string>;
  assetMedia: Map<string, { handle: string; path: string }>;
  albumAssetIds: Map<string, string[]>;
};

export type Strength = "weak" | "moderate" | "strong" | "conclusive";
export type Confidence = "very-low" | "low" | "normal" | "high" | "very-high";
export type HypothesisStatus =
  | "draft"
  | "proposed"
  | "accepted"
  | "rejected"
  | "deferred"
  | "withdrawn"
  | "superseded"
  | "applied"
  | "invalidated"
  | "reverted";
