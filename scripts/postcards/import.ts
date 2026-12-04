import { familyIntegrationPool } from "@/lib/gramps/db";
import { storePostcardTranscript } from "@/lib/gramps/postcards";
import { downloadFile, getBatch } from "@/lib/postcards/openai";
import { parseBatchFile, type ParsedBatchLine } from "@/lib/postcards/response";
import {
  countsAsTranscription,
  handwrittenDateLines,
} from "@/lib/postcards/sections";
import {
  listOpenBatchIds,
  listPendingGrampsWrites,
  markBatchUnresolved,
  markGrampsWritten,
  recordImport,
} from "@/lib/postcards/store";

const TERMINAL = new Set(["completed", "failed", "expired", "cancelled"]);

function out(line: string) {
  process.stdout.write(`${line}\n`);
}

async function fileLines(fileId: string | null): Promise<ParsedBatchLine[]> {
  if (!fileId) return [];
  return parseBatchFile(await downloadFile(fileId));
}

async function main() {
  const isoDate = new Date().toISOString().slice(0, 10);
  const batchIds = await listOpenBatchIds();
  if (batchIds.length === 0) out("No open batches.");

  for (const batchId of batchIds) {
    const batch = await getBatch(batchId);
    if (!TERMINAL.has(batch.status)) {
      out(`Batch ${batchId} is ${batch.status}.`);
      continue;
    }
    const lines = [
      ...(await fileLines(batch.output_file_id)),
      ...(await fileLines(batch.error_file_id)),
    ];
    for (const line of lines) {
      const row = await recordImport({
        requestId: line.customId,
        status: line.status,
        sections: line.sections,
        raw: line.raw,
        usage: line.usage,
      });
      if (!row) out(`Unknown request ${line.customId} in batch ${batchId}.`);
      else out(`${line.customId} ${line.status}`);
    }
    const leftover = batch.status === "expired" ? "expired" : "failed";
    const count = await markBatchUnresolved(batchId, leftover);
    if (count > 0) {
      out(`Batch ${batchId}: marked ${count} unresolved request(s) ${leftover}.`);
    }
  }

  const pending = await listPendingGrampsWrites();
  for (const row of pending) {
    if (!countsAsTranscription(row.sections)) {
      out(`${row.requestId} completed with no transcript`);
      continue;
    }
    const action = await storePostcardTranscript({
      pairId: row.pairId,
      assetId: row.assetId,
      sections: row.sections,
      isoDate,
    });
    await markGrampsWritten(row.requestId);
    out(`${row.requestId} stored (${action})`);
    for (const dateLine of handwrittenDateLines(row.sections)) {
      out(`  date: ${dateLine}`);
    }
  }
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  })
  .finally(() => familyIntegrationPool().end());
