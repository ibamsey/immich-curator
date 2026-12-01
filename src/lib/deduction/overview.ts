import { deductionContext, withIndexedAt } from "@/lib/deduction/context";
import { ledgerCounts } from "@/lib/deduction/ledger";
import { listAnalyses } from "@/lib/deduction/cache";
import { parsePersonName } from "@/lib/people/parse-person-name";
import { groupPeopleBySimilarNames } from "@/lib/people/name-similarity-groups";
import { faceCountBand } from "@/lib/deduction/tree-logic";
import { unknownFaceValue } from "@/lib/deduction/unknown-faces";

export async function getCollectionOverview(refresh = false) {
  const ctx = await deductionContext({ refresh });
  const { snapshot, selection } = ctx;
  const assets = {
    total: selection.assetIds.size,
    byFaceCountBand: {} as Record<string, number>,
    byState: { "all-named": 0, "partly-named": 0, "none-named": 0, "no-faces": 0 },
    withDescription: 0,
    withAnalysis: 0,
  };
  const faces = { total: 0, named: 0, clustered: 0, isolated: 0, manual: 0 };
  for (const assetId of selection.assetIds) {
    const asset = snapshot.assets.get(assetId);
    if (!asset) continue;
    const band = faceCountBand(asset.faceIds.length);
    assets.byFaceCountBand[band] = (assets.byFaceCountBand[band] ?? 0) + 1;
    assets.byState[asset.state] += 1;
    if (asset.description) assets.withDescription += 1;
    for (const faceId of asset.faceIds) {
      const face = snapshot.faces.get(faceId);
      if (!face) continue;
      faces.total += 1;
      if (face.source === "manual") faces.manual += 1;
      if (face.personName) faces.named += 1;
      else if (face.unnamedCluster) faces.clustered += 1;
      else faces.isolated += 1;
    }
  }
  const people = {
    named: 0,
    clusters: 0,
    linked: 0,
    withBirthDate: 0,
  };
  const tree = {
    people: selection.treeHandles.size,
    families: selection.familyHandles.size,
    ofTree: snapshot.treePeople.size,
  };
  for (const person of snapshot.immichPeople.values()) {
    if (!selection.immichPersonIds.has(person.id) && selection.immichPersonIds.size) {
      /* keep global named counts in scope when possible */
    }
    if (person.named) people.named += 1;
    else if (person.faceCount > 0) people.clusters += 1;
    if (person.treeHandle) people.linked += 1;
    if (person.birthDate) people.withBirthDate += 1;
  }
  const named = [...snapshot.immichPeople.values()].filter((person) => person.named);
  const similar = groupPeopleBySimilarNames(named.map((person) => ({ id: person.id, name: person.name })));
  const hygiene = {
    likelyDuplicates: similar.map((group) => ({
      label: group.label,
      members: group.members.map((member) => member.name),
    })),
    unknownOrUncertain: named
      .map((person) => ({ name: person.name, parsed: parsePersonName(person.name) }))
      .filter(
        (row) =>
          row.parsed.unknownParts.length > 0 ||
          row.parsed.uncertain.wholeName ||
          row.parsed.issues.length > 0,
      )
      .map((row) => ({
        name: row.name,
        unknownParts: row.parsed.unknownParts,
        issues: row.parsed.issues,
        uncertain: row.parsed.uncertain.wholeName,
      })),
  };
  const topUnknowns = [...selection.faceIds]
    .map((faceId) => snapshot.faces.get(faceId))
    .filter((face): face is NonNullable<typeof face> => face != null && !face.personName)
    .map((face) => ({
      faceId: face.faceId,
      assetId: face.assetId,
      widthPx: face.widthPx,
      value: unknownFaceValue(snapshot, face),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  const ledger = await ledgerCounts().catch(() => ({
    evidence: 0,
    hypotheses: {},
    openQuestions: 0,
  }));

  let withAnalysis = 0;
  for (const assetId of [...selection.assetIds].slice(0, 50)) {
    const analyses = await listAnalyses(assetId).catch(() => []);
    if (analyses.length) withAnalysis += 1;
  }
  assets.withAnalysis = withAnalysis;

  return withIndexedAt(ctx, {
    assets,
    faces,
    people,
    tree,
    ledger,
    topUnknowns,
    documents: { total: 0, withTranscript: 0, withReading: 0 },
    hygiene,
  });
}
