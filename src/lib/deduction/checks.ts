import { parsePersonName } from "@/lib/people/parse-person-name";
import { getSnapshot } from "@/lib/deduction/snapshot";
import { aliveInWindow, ageInWindow, ageOverlaps } from "@/lib/deduction/tree-logic";
import type { DeductionSnapshot } from "@/lib/deduction/types";

export type CheckResult = {
  passed: boolean;
  violations: Array<{ check: string; message: string; subjects?: unknown }>;
  warnings: Array<{ check: string; message: string }>;
};

export async function checkHypothesisDraft(input: {
  type: string;
  subjects: Array<{ type: string; id: string }>;
  claim?: Record<string, unknown>;
  summary: string;
  evidence?: Array<{ evidenceId: string; bearing?: string }>;
  alternatives?: unknown[];
  confidence?: string;
  dependsOn?: string[];
}): Promise<CheckResult> {
  const snapshot = await getSnapshot();
  return checkAgainstSnapshot(snapshot, input);
}

export function checkAgainstSnapshot(
  snapshot: DeductionSnapshot,
  input: {
    type: string;
    subjects: Array<{ type: string; id: string }>;
    claim?: Record<string, unknown>;
    summary: string;
    evidence?: Array<{ evidenceId: string }>;
    alternatives?: unknown[];
    confidence?: string;
    dependsOn?: string[];
  },
): CheckResult {
  const violations: CheckResult["violations"] = [];
  const warnings: CheckResult["warnings"] = [];

  for (const subject of input.subjects) {
    if (subject.type === "asset" && !snapshot.assets.has(subject.id)) {
      violations.push({ check: "Subjects exist", message: `Unknown asset ${subject.id}` });
    }
    if (subject.type === "face" && !snapshot.faces.has(subject.id)) {
      violations.push({ check: "Subjects exist", message: `Unknown face ${subject.id}` });
    }
    if (subject.type === "immich-person" && !snapshot.immichPeople.has(subject.id)) {
      violations.push({
        check: "Subjects exist",
        message: `Unknown Immich person ${subject.id}`,
      });
    }
    if (
      (subject.type === "tree-person" || subject.type === "gramps-person") &&
      !snapshot.treePeople.has(subject.id) &&
      !snapshot.treeByGrampsId.has(subject.id)
    ) {
      violations.push({ check: "Subjects exist", message: `Unknown tree person ${subject.id}` });
    }
  }

  const treeSubject = input.subjects.find(
    (subject) => subject.type === "tree-person" || subject.type === "gramps-person",
  );
  const tree =
    treeSubject &&
    (snapshot.treePeople.get(treeSubject.id) ??
      snapshot.treePeople.get(snapshot.treeByGrampsId.get(treeSubject.id) ?? ""));
  const window = claimWindow(input.claim);
  if (tree && window) {
    const life = aliveInWindow(tree.birthYear, tree.deathYear, window.from, window.to);
    if (!life.pass) {
      violations.push({
        check: "Lifespan (H1)",
        message: `${tree.displayName} was not alive in ${window.from}–${window.to}`,
      });
    } else if (life.unknown) {
      warnings.push({ check: "Lifespan (H1)", message: "Birth or death year unknown" });
    }
    const apparent = claimAge(input.claim);
    const actual = ageInWindow(tree.birthYear, window.from, window.to);
    if (apparent && actual && !ageOverlaps(apparent, actual)) {
      warnings.push({
        check: "Age (H2)",
        message: `Apparent age ${apparent.min}–${apparent.max} does not overlap ${actual.min}–${actual.max}`,
      });
    }
  }

  if (["face-is-person", "cluster-is-person", "name-cluster", "same-person"].includes(input.type)) {
    const face = input.subjects.find((subject) => subject.type === "face");
    const person = input.subjects.find((subject) => subject.type === "immich-person");
    if (face && person) {
      const indexedFace = snapshot.faces.get(face.id);
      const asset = indexedFace ? snapshot.assets.get(indexedFace.assetId) : null;
      if (asset) {
        const already = asset.faceIds.some((id) => {
          const other = snapshot.faces.get(id);
          return other && other.faceId !== face.id && other.personId === person.id;
        });
        if (already) {
          violations.push({
            check: "Once per photograph (H4)",
            message: "That person is already named on this photograph",
          });
        }
      }
    }
  }

  if (input.type === "person-link" || input.type === "new-tree-person") {
    const immich = input.subjects.find((subject) => subject.type === "immich-person");
    const treeId = input.subjects.find(
      (subject) => subject.type === "tree-person" || subject.type === "gramps-person",
    );
    if (immich && snapshot.linksByImmich.has(immich.id)) {
      violations.push({
        check: "One-to-one link (H6)",
        message: "Immich person is already linked",
      });
    }
    if (treeId) {
      const handle = snapshot.treeByGrampsId.get(treeId.id) ?? treeId.id;
      if (snapshot.linksByHandle.has(handle)) {
        violations.push({
          check: "One-to-one link (H6)",
          message: "Tree person is already linked",
        });
      }
    }
  }

  if (input.dependsOn?.includes("self")) {
    violations.push({ check: "No circle", message: "dependsOn includes itself" });
  }

  const confidence = input.confidence ?? "low";
  const strongEnough = ["normal", "high", "very-high"].includes(confidence);
  if (strongEnough && (!input.evidence || input.evidence.length === 0)) {
    violations.push({
      check: "Evidence floor",
      message: "Normal or higher confidence needs moderate or better evidence",
    });
  }

  const identityTypes = ["face-is-person", "cluster-is-person", "name-cluster", "person-link"];
  if (identityTypes.includes(input.type)) {
    const alts = Array.isArray(input.alternatives) ? input.alternatives : [];
    const hasNotRecorded = alts.some((item) => JSON.stringify(item).toLowerCase().includes("not"));
    if (!hasNotRecorded) {
      warnings.push({
        check: "Alternatives present",
        message: 'Identity hypotheses should consider "not recorded yet"',
      });
    }
  }

  if (input.type === "name-correction") {
    const name = String(input.claim?.name ?? input.summary);
    const parsed = parsePersonName(name);
    if (parsed.issues.includes("single word") && !parsed.surname && parsed.given.length === 0) {
      warnings.push({ check: "Name form", message: "Proposed name is a single word" });
    }
  }

  return {
    passed: violations.length === 0,
    violations,
    warnings,
  };
}

function claimWindow(claim?: Record<string, unknown>): { from: number; to: number } | null {
  if (!claim) return null;
  const window = claim.window as { from?: number; to?: number } | undefined;
  if (window?.from != null && window.to != null) return { from: window.from, to: window.to };
  return null;
}

function claimAge(claim?: Record<string, unknown>): { min: number; max: number } | null {
  if (!claim) return null;
  const age = claim.age as { min?: number; max?: number } | undefined;
  if (age?.min != null && age.max != null) return { min: age.min, max: age.max };
  return null;
}
