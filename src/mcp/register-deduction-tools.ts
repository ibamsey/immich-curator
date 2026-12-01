import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { runTool, toolErr, toolOk } from "@/mcp/tool-result";
import { deductionContext, withIndexedAt } from "@/lib/deduction/context";
import { applyScope, countsFromSelection, saveScope } from "@/lib/deduction/scope";
import { getCollectionOverview } from "@/lib/deduction/overview";
import {
  findMentions,
  findRelatedAssets,
  findTreeEvents,
  getAssetDossier,
  getCooccurrence,
  getFamilyAt,
  getPersonDossier,
  getRelationship,
  listUnknownFaces,
  matchFamilyComposition,
  rankPeopleForFace,
  searchAssets,
  searchTreeCandidates,
} from "@/lib/deduction/queries";
import { clusterUnknownFaces, findSimilarFaces } from "@/lib/deduction/similar-faces";
import { getAssetImage } from "@/lib/deduction/images";
import { resolveName } from "@/lib/deduction/names";
import { saveAnalysis } from "@/lib/deduction/cache";
import { ensureNameForms } from "@/lib/deduction/name-forms";
import {
  closeQuestion,
  insertEvidence,
  insertHypothesis,
  insertQuestion,
  findOpenHypothesis,
  getHypothesis,
  listHypotheses,
  listQuestions,
  listReferences,
  upsertReference,
} from "@/lib/deduction/ledger";
import { checkHypothesisDraft } from "@/lib/deduction/checks";
import { endSession, startSession } from "@/lib/deduction/sessions";
import type { ScopeBrief } from "@/lib/deduction/types";

const refreshSchema = z.boolean().optional().describe("Rebuild Immich and Gramps snapshots");
const ignoreScopeSchema = z.boolean().optional();

function readOnly() {
  return {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  } as const;
}

function ledgerHint() {
  return {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  } as const;
}

export function registerDeductionTools(server: McpServer): void {
  server.registerTool(
    "get_scope",
    {
      title: "Get scope",
      description:
        "Return the active investigation brief, its short ref, and how many records it selects. Call start_session at the start of an investigation visit.",
      inputSchema: z.object({ refresh: refreshSchema }),
      annotations: readOnly(),
    },
    async (args) =>
      runTool(async () => {
        const ctx = await deductionContext({ refresh: args.refresh });
        return withIndexedAt(ctx, {
          scopeId: ctx.scope?.id ?? null,
          ref: ctx.scope?.ref ?? null,
          scope: ctx.scope?.brief ?? null,
          selects: countsFromSelection(ctx.snapshot, ctx.selection),
          warnings: [],
        });
      }),
  );

  server.registerTool(
    "set_scope",
    {
      title: "Set scope",
      description:
        "Create or replace the active investigation brief (families, places, dates, collections).",
      inputSchema: z.object({
        title: z.string().min(1),
        families: z.array(z.object({ surname: z.string(), anchors: z.array(z.string()).optional() })).optional(),
        places: z.array(z.object({ name: z.string(), includes: z.array(z.string()).optional() })).optional(),
        dates: z.object({ from: z.number().optional(), to: z.number().optional() }).optional(),
        collections: z
          .object({
            albumIds: z.array(z.string()).optional(),
            tagValues: z.array(z.string()).optional(),
            assetIds: z.array(z.string()).optional(),
          })
          .optional(),
        custodians: z.array(z.unknown()).optional(),
        correspondence: z.unknown().optional(),
        names: z.unknown().optional(),
        exclude: z
          .object({
            assetIds: z.array(z.string()).optional(),
            personIds: z.array(z.string()).optional(),
            maxFacesPerAsset: z.number().optional(),
          })
          .optional(),
        policy: z.unknown().optional(),
        notes: z.string().optional(),
        refresh: refreshSchema,
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(async () => {
        const { refresh, ...briefFields } = args;
        const brief = briefFields as ScopeBrief;
        const stored = await saveScope(brief);
        const ctx = await deductionContext({ refresh });
        const selection = applyScope(ctx.snapshot, stored.brief);
        return withIndexedAt(ctx, {
          scopeId: stored.id,
          ref: stored.ref,
          scope: stored.brief,
          selects: countsFromSelection(ctx.snapshot, selection),
          warnings: [],
        });
      }),
  );

  server.registerTool(
    "start_session",
    {
      title: "Start investigation session",
      description:
        "Open a visit on an investigation. Call this at the start of every investigation visit, before gathering evidence. Pass the short ref to revisit that investigation; it becomes active. Closes a leftover open visit as not closed.",
      inputSchema: z.object({
        scope: z.string().optional().describe("Short ref or scope UUID. Defaults to the active investigation."),
        agent: z.string().min(1).describe("Client and model label"),
        intent: z.string().optional(),
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(async () => {
        const ctx = await deductionContext();
        return startSession({
          scope: args.scope,
          agent: args.agent,
          intent: args.intent,
          active: ctx.scope,
        });
      }),
  );

  server.registerTool(
    "end_session",
    {
      title: "End investigation session",
      description:
        "Close the visit with a short summary. Call this before finishing an investigation visit. A second call replaces the summary.",
      inputSchema: z.object({
        sessionId: z.string().min(1),
        summary: z.string().min(1),
      }),
      annotations: ledgerHint(),
    },
    async (args) => runTool(() => endSession(args)),
  );

  server.registerTool(
    "get_collection_overview",
    {
      title: "Collection overview",
      description: "Counts of photographs, faces, people, ledger items, and the most useful unknowns.",
      inputSchema: z.object({ refresh: refreshSchema }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => getCollectionOverview(Boolean(args.refresh))),
  );

  server.registerTool(
    "search_assets",
    {
      title: "Search photographs",
      description:
        "Find photographs by text, people, tags, face count, print size, or scene. Capture dates are scan dates and are not returned.",
      inputSchema: z.object({
        text: z.string().optional(),
        smartQuery: z.string().optional(),
        similarToAssetId: z.string().optional(),
        personIds: z.array(z.string()).optional(),
        tagValues: z.array(z.string()).optional(),
        albumIds: z.array(z.string()).optional(),
        faceCount: z.object({ min: z.number().optional(), max: z.number().optional() }).optional(),
        state: z.enum(["all-named", "partly-named", "none-named", "no-faces"]).optional(),
        printSizeMm: z
          .object({ width: z.number(), height: z.number(), tolerance: z.number().optional() })
          .optional(),
        container: z.string().optional(),
        hasDescription: z.boolean().optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
        ignoreScope: ignoreScopeSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => searchAssets(args)),
  );

  server.registerTool(
    "get_asset_dossier",
    {
      title: "Photograph dossier",
      description: "Everything known about one photograph: faces, tags, print size, analyses.",
      inputSchema: z.object({ assetId: z.string().min(1), refresh: refreshSchema }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => getAssetDossier(args.assetId, args.refresh)),
  );

  server.registerTool(
    "get_asset_image",
    {
      title: "Photograph image",
      description:
        "Return one JPEG of a photograph for the agent to look at (whole, annotated, face, faces-sheet, or region). One image per call.",
      inputSchema: z.object({
        assetId: z.string().optional(),
        documentId: z.string().optional(),
        view: z.enum(["whole", "annotated", "face", "faces-sheet", "region"]).optional(),
        faceId: z.string().optional(),
        region: z
          .object({
            x: z.number(),
            y: z.number(),
            width: z.number(),
            height: z.number(),
          })
          .optional(),
        marginPercent: z.number().optional(),
        maxEdgePx: z.number().optional(),
      }),
      annotations: readOnly(),
    },
    async (args) => {
      try {
        const result = await getAssetImage(args);
        const payload = { legend: result.legend, mimeType: result.image.mimeType };
        return toolOk(payload, [result.image]);
      } catch (error) {
        return toolErr(error);
      }
    },
  );

  server.registerTool(
    "find_related_assets",
    {
      title: "Related photographs",
      description: "Photographs that may belong with this one (scan order, print size, pouch, people).",
      inputSchema: z.object({
        assetId: z.string().min(1),
        signals: z.array(z.string()).optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => findRelatedAssets(args)),
  );

  server.registerTool(
    "list_unknown_faces",
    {
      title: "Unknown faces",
      description: "Work list of unnamed clusters and isolated faces, ordered by expected value.",
      inputSchema: z.object({
        kind: z.enum(["cluster", "isolated", "both"]).optional(),
        minFaceWidthPx: z.number().optional(),
        maxFacesInAsset: z.number().optional(),
        withKnownCompanions: z.boolean().optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => listUnknownFaces(args)),
  );

  server.registerTool(
    "rank_people_for_face",
    {
      title: "Rank people for a face",
      description:
        "Immich similarity order for a face or cluster. Returns rank only, not distance. Refuses a manual face.",
      inputSchema: z.object({
        faceId: z.string().optional(),
        clusterId: z.string().optional(),
        among: z.array(z.string()).optional(),
        limit: z.number().optional(),
        excludePeopleInSameAsset: z.boolean().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => rankPeopleForFace(args)),
  );

  server.registerTool(
    "find_similar_faces",
    {
      title: "Find similar faces",
      description:
        "Nearest faces by pgvector cosine distance from Immich face_search. Includes isolated faces. Refuses a manual face. Does not write Immich.",
      inputSchema: z.object({
        faceId: z.string(),
        limit: z.number().optional(),
        maxDistance: z.number().optional(),
        onlyIsolated: z.boolean().optional(),
        excludeSameAsset: z.boolean().optional(),
        refresh: refreshSchema,
        ignoreScope: ignoreScopeSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => findSimilarFaces(args)),
  );

  server.registerTool(
    "cluster_unknown_faces",
    {
      title: "Cluster unknown faces",
      description:
        "Suggested groups of isolated faces closer than maxDistance. Does not write Immich people or clusters.",
      inputSchema: z.object({
        maxDistance: z.number().optional(),
        minFaces: z.number().optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
        ignoreScope: ignoreScopeSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => clusterUnknownFaces(args)),
  );

  server.registerTool(
    "get_person_dossier",
    {
      title: "Person dossier",
      description: "A person across Immich and Gramps: names, vitals, family, photographs, companions.",
      inputSchema: z.object({
        immichPersonId: z.string().optional(),
        grampsId: z.string().optional(),
        include: z.array(z.string()).optional(),
        atYear: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => getPersonDossier(args)),
  );

  server.registerTool(
    "get_cooccurrence",
    {
      title: "Co-occurrence",
      description: "Who appears with this person, weighted so large groups do not dominate.",
      inputSchema: z.object({
        personId: z.string().optional(),
        clusterId: z.string().optional(),
        minShared: z.number().optional(),
        weightByGroupSize: z.boolean().optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => getCooccurrence(args)),
  );

  server.registerTool(
    "search_tree_candidates",
    {
      title: "Search tree candidates",
      description:
        "Who in the tree could this be? Eliminates by lifespan, age, sex, place, and name rules. Always includes notInTreeIsPossible.",
      inputSchema: z.object({
        window: z.object({ from: z.number(), to: z.number() }).optional(),
        age: z.object({ min: z.number(), max: z.number() }).optional(),
        sex: z.enum(["M", "F"]).optional(),
        bornBetween: z.object({ from: z.number(), to: z.number() }).optional(),
        givenName: z.string().optional(),
        surname: z.string().optional(),
        name: z.string().optional(),
        places: z.array(z.string()).optional(),
        relatedTo: z.object({ grampsId: z.string(), maxDegrees: z.number().optional() }).optional(),
        linkState: z.enum(["any", "linked", "unlinked"]).optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => searchTreeCandidates(args)),
  );

  server.registerTool(
    "get_family",
    {
      title: "Family at a year",
      description: "A Gramps family as it stood at a date: parents, children, ages.",
      inputSchema: z.object({
        familyId: z.string().optional(),
        grampsId: z.string().optional(),
        as: z.enum(["parent", "child"]).optional(),
        atYear: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => getFamilyAt(args)),
  );

  server.registerTool(
    "get_relationship",
    {
      title: "Relationship",
      description: "How two tree people are related (Gramps API plus a family-graph path).",
      inputSchema: z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => getRelationship(args.from, args.to, args.refresh)),
  );

  server.registerTool(
    "match_family_composition",
    {
      title: "Match family composition",
      description: "Which tree family fits a group of adults and children of given ages in a year window.",
      inputSchema: z.object({
        members: z.array(
          z.object({
            label: z.string(),
            sex: z.enum(["M", "F"]).optional(),
            age: z.object({ min: z.number(), max: z.number() }).optional(),
          }),
        ),
        window: z.object({ from: z.number(), to: z.number() }),
        surnames: z.array(z.string()).optional(),
        allowMissing: z.number().optional(),
        allowExtra: z.number().optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => matchFamilyComposition(args)),
  );

  server.registerTool(
    "find_tree_events",
    {
      title: "Find tree events",
      description: "Events in the tree that a photograph might show or that bound its date.",
      inputSchema: z.object({
        types: z.array(z.string()).optional(),
        window: z.object({ from: z.number(), to: z.number() }).optional(),
        places: z.array(z.string()).optional(),
        involving: z.object({ grampsId: z.string() }).optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => findTreeEvents(args)),
  );

  server.registerTool(
    "save_asset_analysis",
    {
      title: "Save photograph analysis",
      description:
        "Store a transcription, dating, scene, faces, or physical reading on the photograph. Status is proposed.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        kind: z.enum(["transcription", "dating", "scene", "faces", "physical"]),
        result: z.unknown(),
        method: z.unknown().optional(),
        sources: z.unknown().optional(),
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(() =>
        saveAnalysis({
          assetId: args.assetId,
          kind: args.kind,
          result: args.result,
          method: args.method ?? {},
          sources: args.sources,
        }),
      ),
  );

  server.registerTool(
    "get_reference",
    {
      title: "Get reference",
      description: "Look up shared research (studio, fashion, format, name-form, place).",
      inputSchema: z.object({
        kind: z.enum(["studio", "format", "fashion", "uniform", "postal", "name-form", "place"]).optional(),
        key: z.string().optional(),
        query: z.string().optional(),
      }),
      annotations: readOnly(),
    },
    async (args) =>
      runTool(async () => {
        if (args.kind === "name-form") await ensureNameForms();
        return { references: await listReferences(args.kind, args.query ?? args.key) };
      }),
  );

  server.registerTool(
    "save_reference",
    {
      title: "Save reference",
      description: "Store shared research keyed by kind and normalised key.",
      inputSchema: z.object({
        kind: z.string().min(1),
        key: z.string().min(1),
        value: z.unknown(),
        sources: z.unknown().optional(),
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(async () => {
        await upsertReference({
          kind: args.kind,
          key: args.key,
          value: args.value,
          sources: args.sources ?? [],
        });
        return { ok: true, kind: args.kind, key: args.key };
      }),
  );

  server.registerTool(
    "record_evidence",
    {
      title: "Record evidence",
      description: "Record one observation. Immutable once stored.",
      inputSchema: z.object({
        kind: z.string().min(1),
        subjects: z.array(z.object({ type: z.string(), id: z.string() })),
        statement: z.string().min(1),
        data: z.unknown().optional(),
        source: z.unknown().optional(),
        strength: z.enum(["weak", "moderate", "strong", "conclusive"]),
        independenceKey: z.string().optional(),
        assumes: z.array(z.string()).optional(),
        recordedBy: z.string().optional(),
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(async () => {
        const ctx = await deductionContext();
        const row = await insertEvidence({
          scopeId: ctx.scope?.id ?? null,
          kind: args.kind,
          statement: args.statement,
          data: args.data ?? {},
          source: args.source ?? { tool: "record_evidence" },
          strength: args.strength,
          independenceKey: args.independenceKey,
          recordedBy: args.recordedBy ?? "agent",
          subjects: args.subjects,
          assumes: args.assumes,
        });
        const data = args.data as { questionId?: string } | undefined;
        if (data?.questionId) await closeQuestion(data.questionId, row.id);
        return row;
      }),
  );

  server.registerTool(
    "propose_hypothesis",
    {
      title: "Propose hypothesis",
      description:
        "Record a claim with evidence. Checks run automatically. Violations keep it as draft. This tool does not write names to Immich or Gramps.",
      inputSchema: z.object({
        type: z.string().min(1),
        subjects: z.array(z.object({ type: z.string(), id: z.string() })),
        claim: z.unknown().optional(),
        summary: z.string().min(1),
        evidence: z
          .array(z.object({ evidenceId: z.string(), bearing: z.string().optional(), note: z.string().optional() }))
          .optional(),
        alternatives: z.array(z.unknown()).optional(),
        confidence: z.enum(["very-low", "low", "normal", "high", "very-high"]).optional(),
        dependsOn: z.array(z.string()).optional(),
        status: z.enum(["draft", "proposed"]).optional(),
        proposedBy: z.string().optional(),
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(async () => {
        const existing = await findOpenHypothesis(args.type, args.summary);
        if (existing) return { hypothesisId: existing.id, status: existing.status, reused: true };
        const checks = await checkHypothesisDraft({
          type: args.type,
          subjects: args.subjects,
          claim: (args.claim ?? {}) as Record<string, unknown>,
          summary: args.summary,
          evidence: args.evidence,
          alternatives: args.alternatives,
          confidence: args.confidence,
          dependsOn: args.dependsOn,
        });
        const ctx = await deductionContext();
        const status = checks.passed && (args.status ?? "proposed") === "proposed" ? "proposed" : "draft";
        const row = await insertHypothesis({
          scopeId: ctx.scope?.id ?? null,
          type: args.type,
          claim: args.claim ?? {},
          summary: args.summary,
          alternatives: args.alternatives ?? [],
          confidence: args.confidence ?? "low",
          checks,
          status,
          proposedBy: args.proposedBy ?? "agent",
          subjects: args.subjects,
          evidence: (args.evidence ?? []).map((item) => ({
            evidenceId: item.evidenceId,
            bearing: item.bearing ?? "supports",
            note: item.note,
          })),
          dependsOn: args.dependsOn,
        });
        return { hypothesisId: row.id, status: row.status, checks };
      }),
  );

  server.registerTool(
    "check_hypothesis",
    {
      title: "Check hypothesis",
      description: "Run server checks on a stored hypothesis or a draft, without changing anything.",
      inputSchema: z.object({
        hypothesisId: z.string().optional(),
        type: z.string().optional(),
        subjects: z.array(z.object({ type: z.string(), id: z.string() })).optional(),
        claim: z.unknown().optional(),
        summary: z.string().optional(),
        evidence: z.array(z.object({ evidenceId: z.string() })).optional(),
        alternatives: z.array(z.unknown()).optional(),
        confidence: z.string().optional(),
        dependsOn: z.array(z.string()).optional(),
      }),
      annotations: readOnly(),
    },
    async (args) =>
      runTool(async () => {
        if (args.hypothesisId) {
          const row = await getHypothesis(args.hypothesisId);
          if (!row) throw new Error("Unknown hypothesis");
          const checks = await checkHypothesisDraft({
            type: row.type,
            subjects: [],
            claim: (row.claim ?? {}) as Record<string, unknown>,
            summary: row.summary,
            alternatives: Array.isArray(row.alternatives) ? row.alternatives : [],
            confidence: row.confidence,
          });
          return checks;
        }
        if (!args.type || !args.summary) throw new Error("Provide hypothesisId or a full draft");
        return checkHypothesisDraft({
          type: args.type,
          subjects: args.subjects ?? [],
          claim: (args.claim ?? {}) as Record<string, unknown>,
          summary: args.summary,
          evidence: args.evidence,
          alternatives: args.alternatives,
          confidence: args.confidence,
          dependsOn: args.dependsOn,
        });
      }),
  );

  server.registerTool(
    "list_hypotheses",
    {
      title: "List hypotheses",
      description: "The review queue and the record of claims.",
      inputSchema: z.object({
        status: z.string().optional(),
        type: z.string().optional(),
        limit: z.number().optional(),
      }),
      annotations: readOnly(),
    },
    async (args) =>
      runTool(async () => ({
        items: await listHypotheses({ status: args.status, type: args.type, limit: args.limit ?? 20 }),
      })),
  );

  server.registerTool(
    "ask_question",
    {
      title: "Ask a question",
      description: "Record a question for a relative. An answer is stored later as testimony evidence.",
      inputSchema: z.object({
        question: z.string().min(1),
        forWhom: z.string().optional(),
        subjects: z.array(z.object({ type: z.string(), id: z.string() })).optional(),
        wouldSettle: z.array(z.string()).optional(),
        assetIds: z.array(z.string()).optional(),
      }),
      annotations: ledgerHint(),
    },
    async (args) =>
      runTool(async () => {
        const ctx = await deductionContext();
        const row = await insertQuestion({
          scopeId: ctx.scope?.id ?? null,
          question: args.question,
          forWhom: args.forWhom,
          wouldSettle: args.wouldSettle ?? [],
        });
        return { questionId: row.id };
      }),
  );

  server.registerTool(
    "list_questions",
    {
      title: "List questions",
      description: "Open or answered questions, ordered by how many hypotheses each would settle.",
      inputSchema: z.object({
        status: z.enum(["open", "answered"]).optional(),
        forWhom: z.string().optional(),
      }),
      annotations: readOnly(),
    },
    async (args) =>
      runTool(async () => ({ items: await listQuestions(args.status ?? "open") })),
  );

  server.registerTool(
    "resolve_name",
    {
      title: "Resolve name",
      description:
        "Who could this name be? Parses Immich convention marks and matches short forms, other given names, spelling, and maiden or married surnames.",
      inputSchema: z.object({
        name: z.string().min(1),
        window: z.object({ from: z.number(), to: z.number() }).optional(),
        sex: z.enum(["M", "F"]).optional(),
        circleOf: z.array(z.string()).optional(),
        places: z.array(z.string()).optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => resolveName(args)),
  );

  server.registerTool(
    "find_mentions",
    {
      title: "Find mentions",
      description: "Find a name in photograph descriptions and cached transcriptions.",
      inputSchema: z.object({
        name: z.string().optional(),
        personId: z.string().optional(),
        limit: z.number().optional(),
        refresh: refreshSchema,
      }),
      annotations: readOnly(),
    },
    async (args) => runTool(() => findMentions(args)),
  );

}
