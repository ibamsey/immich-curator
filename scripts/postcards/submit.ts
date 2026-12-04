import { mkdir, writeFile } from "node:fs/promises";
import { familyIntegrationPool } from "@/lib/gramps/db";
import { listMessageSides } from "@/lib/postcards/candidates";
import { requireOpenAiKey } from "@/lib/postcards/openai";
import { listAttempts } from "@/lib/postcards/store";
import {
  chooseForCli,
  DEFAULT_MODEL,
  jsonlFromLines,
  requestLines,
  submitBatch,
  submitSyncLine,
} from "@/lib/postcards/submit-run";

const DEFAULT_LIMIT = 10;

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  return process.argv[index + 1];
}

function out(line: string) {
  process.stdout.write(`${line}\n`);
}

async function main() {
  const force = process.argv.includes("--force");
  const dryRun = process.argv.includes("--dry-run");
  const sync = process.argv.includes("--sync");
  const model = arg("--model") ?? DEFAULT_MODEL;
  const pair = arg("--pair");
  const limit = Number(arg("--limit") ?? DEFAULT_LIMIT);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("--limit must be a positive integer");
  }
  if (!dryRun) requireOpenAiKey();

  const [assets, attempts] = await Promise.all([listMessageSides(), listAttempts()]);
  const chosen = chooseForCli({ assets, attempts, force, pair, limit });
  if (chosen.length === 0) {
    out("No postcards to submit.");
    return;
  }

  const lines = await requestLines(chosen, model);
  const jsonl = jsonlFromLines(lines);

  if (dryRun) {
    await mkdir(".postcards", { recursive: true });
    const path = ".postcards/batch.jsonl";
    await writeFile(path, jsonl);
    out(`Dry run: ${chosen.length} request(s), model ${model}, wrote ${path}`);
    for (const card of chosen) out(`${card.requestId} ${card.assetId}`);
    return;
  }

  if (sync) {
    const isoDate = new Date().toISOString().slice(0, 10);
    for (const line of lines) {
      const card = chosen.find((item) => item.requestId === line.custom_id);
      if (!card) continue;
      out(`Reading ${card.requestId}`);
      const outcome = await submitSyncLine(card, line, model, isoDate);
      if (!outcome.stored) {
        out(`${card.requestId} ${outcome.status}, no transcript stored`);
        continue;
      }
      out(`${card.requestId} stored (${outcome.action})`);
      for (const dateLine of outcome.dateLines) out(`  date: ${dateLine}`);
    }
    return;
  }

  const batchId = await submitBatch(chosen, jsonl, model);
  out(`Submitted batch ${batchId} with ${chosen.length} request(s), model ${model}`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  })
  .finally(() => familyIntegrationPool().end());
