-- Curator-owned link rows. Apply to family_integration only.
-- The link row is the source of truth; the Gramps attribute is a cache.

CREATE TABLE IF NOT EXISTS person_links (
  immich_owner_id uuid NOT NULL,
  immich_person_id uuid NOT NULL,
  gramps_person_handle text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (immich_owner_id, immich_person_id),
  UNIQUE (gramps_person_handle)
);

CREATE TABLE IF NOT EXISTS asset_media_links (
  immich_asset_id uuid PRIMARY KEY,
  gramps_media_handle text NOT NULL,
  relative_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deduction_scope (
  id uuid PRIMARY KEY,
  ref text UNIQUE,
  title text NOT NULL,
  brief jsonb NOT NULL,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deduction_session (
  id uuid PRIMARY KEY,
  scope_id uuid NOT NULL REFERENCES deduction_scope (id),
  agent text NOT NULL,
  intent text,
  summary text,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);

CREATE TABLE IF NOT EXISTS deduction_evidence (
  id uuid PRIMARY KEY,
  scope_id uuid REFERENCES deduction_scope (id),
  session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL,
  kind text NOT NULL,
  statement text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  source jsonb NOT NULL,
  strength text NOT NULL,
  independence_key text,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deduction_hypothesis (
  id uuid PRIMARY KEY,
  scope_id uuid REFERENCES deduction_scope (id),
  session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL,
  type text NOT NULL,
  claim jsonb NOT NULL,
  summary text NOT NULL,
  alternatives jsonb NOT NULL DEFAULT '[]',
  confidence text NOT NULL,
  checks jsonb,
  status text NOT NULL DEFAULT 'draft',
  proposed_by text NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  decided_by text,
  decided_at timestamptz,
  decision_note text
);

CREATE TABLE IF NOT EXISTS deduction_subject (
  owner_kind text NOT NULL,
  owner_id uuid NOT NULL,
  subject_type text NOT NULL,
  subject_id text NOT NULL,
  PRIMARY KEY (owner_kind, owner_id, subject_type, subject_id)
);
CREATE INDEX IF NOT EXISTS deduction_subject_lookup ON deduction_subject (subject_type, subject_id);

CREATE TABLE IF NOT EXISTS deduction_hypothesis_evidence (
  hypothesis_id uuid NOT NULL REFERENCES deduction_hypothesis (id) ON DELETE CASCADE,
  evidence_id uuid NOT NULL REFERENCES deduction_evidence (id),
  bearing text NOT NULL,
  note text,
  PRIMARY KEY (hypothesis_id, evidence_id)
);

CREATE TABLE IF NOT EXISTS deduction_dependency (
  owner_kind text NOT NULL,
  owner_id uuid NOT NULL,
  depends_on uuid NOT NULL REFERENCES deduction_hypothesis (id),
  PRIMARY KEY (owner_kind, owner_id, depends_on)
);

CREATE TABLE IF NOT EXISTS deduction_question (
  id uuid PRIMARY KEY,
  scope_id uuid REFERENCES deduction_scope (id),
  session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL,
  question text NOT NULL,
  for_whom text,
  would_settle jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'open',
  answer_evidence_id uuid REFERENCES deduction_evidence (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deduction_reference (
  kind text NOT NULL,
  key text NOT NULL,
  value jsonb NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, key)
);

CREATE TABLE IF NOT EXISTS deduction_asset_analysis (
  asset_id text NOT NULL,
  kind text NOT NULL,
  result jsonb NOT NULL,
  method jsonb NOT NULL DEFAULT '{}',
  sources jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'proposed',
  pinned boolean NOT NULL DEFAULT false,
  analysed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (asset_id, kind)
);

-- Upgrades for databases created before investigation refs and sessions.
ALTER TABLE deduction_scope ADD COLUMN IF NOT EXISTS ref text;
CREATE UNIQUE INDEX IF NOT EXISTS deduction_scope_ref_uidx ON deduction_scope (ref);

CREATE TABLE IF NOT EXISTS deduction_session (
  id uuid PRIMARY KEY,
  scope_id uuid NOT NULL REFERENCES deduction_scope (id),
  agent text NOT NULL,
  intent text,
  summary text,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);

-- One row per submission of a postcard message side. See DES-011.
-- Apply as integration_app. A table created by another role needs:
-- ALTER TABLE postcard_transcription_attempts OWNER TO integration_app;
CREATE TABLE IF NOT EXISTS postcard_transcription_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pair_id text NOT NULL,
  asset_id uuid NOT NULL,
  side text NOT NULL DEFAULT 'r',
  attempt integer NOT NULL,
  request_id text NOT NULL UNIQUE,
  model text NOT NULL,
  prompt_version text NOT NULL,
  batch_id text,
  status text NOT NULL,
  sections jsonb,
  raw_response jsonb,
  usage jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  imported_at timestamptz,
  gramps_written_at timestamptz,
  UNIQUE (pair_id, attempt)
);

ALTER TABLE deduction_evidence ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL;
ALTER TABLE deduction_hypothesis ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL;
ALTER TABLE deduction_question ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES deduction_session (id) ON DELETE SET NULL;
