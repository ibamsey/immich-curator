import { writeFileSync } from "node:fs";
import { getAllPeople, updatePerson } from "@/lib/immich/people";
import { classifyPersonNameCompliance } from "@/lib/people/person-name-compliance";
import { peoplePageHref } from "@/lib/people/bucket-people";

const dryRun = process.argv.includes("--dry-run");
const baseUrl = (process.env.CURATOR_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  "",
);

function personUrl(personId: string): string {
  return `${baseUrl}${peoplePageHref("people", personId)}`;
}

type Row = {
  id: string;
  before: string;
  after?: string;
  class: string;
  message?: string;
};

async function main() {
  const people = await getAllPeople();
  const named = people.filter((p) => p.name?.trim());
  const unnamed = people.filter((p) => !p.name?.trim());

  const compliant: Row[] = [];
  const formatted: Row[] = [];
  const decide: Row[] = [];
  const errors: Array<{ id: string; name: string; error: string }> = [];

  for (const person of named) {
    const before = person.name.trim();
    const result = classifyPersonNameCompliance(before);

    if (result.class === "compliant") {
      compliant.push({ id: person.id, before, class: "compliant" });
      continue;
    }

    if (result.class === "decide") {
      decide.push({
        id: person.id,
        before,
        class: "decide",
        message: result.message,
      });
      continue;
    }

    const after = result.conventional?.trim();
    if (!after || after === before) {
      compliant.push({ id: person.id, before, class: "compliant" });
      continue;
    }

    if (!dryRun) {
      try {
        await updatePerson(person.id, {
          name: after,
          birthDate: person.birthDate ?? null,
        });
      } catch (e) {
        errors.push({
          id: person.id,
          name: before,
          error: e instanceof Error ? e.message : "update failed",
        });
        continue;
      }
    }

    formatted.push({ id: person.id, before, after, class: "format" });
  }

  const lines: string[] = [
    "# Person name compliance pass",
    "",
    `Date: ${new Date().toISOString()}`,
    `Mode: ${dryRun ? "dry-run (no writes)" : "applied format fixes"}`,
    `Base URL: ${baseUrl}`,
    "",
    `Named people: ${named.length}. Unnamed (skipped): ${unnamed.length}.`,
    "",
    `| Class | Count |`,
    `|-------|-------|`,
    `| compliant | ${compliant.length} |`,
    `| format ${dryRun ? "would fix" : "fixed"} | ${formatted.length} |`,
    `| decide (needs you) | ${decide.length} |`,
    `| errors | ${errors.length} |`,
    "",
  ];

  if (formatted.length > 0) {
    lines.push(
      `## ${dryRun ? "Would reformat" : "Reformatted"}`,
      "",
      "| Before | After | Open |",
      "|--------|-------|------|",
    );
    for (const row of formatted.sort((a, b) => a.before.localeCompare(b.before))) {
      lines.push(
        `| ${escapeMd(row.before)} | ${escapeMd(row.after ?? "")} | [curator](${personUrl(row.id)}) |`,
      );
    }
    lines.push("");
  }

  if (decide.length > 0) {
    lines.push("## Needs your decision", "");
    for (const row of decide.sort((a, b) => a.before.localeCompare(b.before))) {
      lines.push(
        `### ${row.before}`,
        "",
        `- **Problem:** ${row.message ?? "Unresolved"}`,
        `- **Open:** [curator](${personUrl(row.id)})`,
        "",
      );
    }
  }

  if (errors.length > 0) {
    lines.push("## Errors", "");
    for (const row of errors) {
      lines.push(
        `- \`${row.name}\` — ${row.error} — [curator](${personUrl(row.id)})`,
      );
    }
    lines.push("");
  }

  const reportPath = "/home/ian/immich-curator/docs/reports/person-name-compliance-pass.md";
  writeFileSync(reportPath, lines.join("\n"));
  process.stdout.write(`${lines.join("\n")}\n`);
  process.stdout.write(`\nReport written: ${reportPath}\n`);
}

function escapeMd(value: string): string {
  return value.replace(/\|/g, "\\|");
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.stack : e}\n`);
  process.exit(1);
});