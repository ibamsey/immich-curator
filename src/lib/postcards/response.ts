import {
  parseSections,
  type TranscriptSections,
} from "@/lib/postcards/sections";

export type ParsedBatchLine = {
  customId: string;
  status: "completed" | "failed" | "expired";
  sections: TranscriptSections | null;
  raw: unknown;
  usage: unknown;
};

type OutputItem = {
  type?: string;
  text?: string;
  content?: OutputItem[];
};

function outputText(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const record = body as {
    output_text?: unknown;
    output?: OutputItem[];
  };
  if (typeof record.output_text === "string") return record.output_text;
  const parts: string[] = [];
  for (const item of record.output ?? []) {
    if (item.type === "output_text" && typeof item.text === "string") {
      parts.push(item.text);
    }
    for (const child of item.content ?? []) {
      if (child.type === "output_text" && typeof child.text === "string") {
        parts.push(child.text);
      }
    }
  }
  return parts.join("\n");
}

export function parseBatchLine(line: unknown): ParsedBatchLine | null {
  if (!line || typeof line !== "object") return null;
  const record = line as {
    custom_id?: unknown;
    error?: { message?: string } | null;
    response?: { status_code?: number; body?: unknown } | null;
  };
  if (typeof record.custom_id !== "string") return null;
  const statusCode = record.response?.status_code;
  const failed = record.error != null || (statusCode != null && statusCode >= 400);
  if (failed) {
    const message = record.error?.message ?? "";
    const expired = /expire/i.test(message);
    return {
      customId: record.custom_id,
      status: expired ? "expired" : "failed",
      sections: null,
      raw: line,
      usage: null,
    };
  }
  const body = record.response?.body;
  const text = outputText(body);
  const sections = text ? parseSections(text) : null;
  const usage =
    body && typeof body === "object" && "usage" in body
      ? (body as { usage?: unknown }).usage ?? null
      : null;
  if (!sections) {
    return {
      customId: record.custom_id,
      status: "failed",
      sections: null,
      raw: line,
      usage,
    };
  }
  return {
    customId: record.custom_id,
    status: "completed",
    sections,
    raw: line,
    usage,
  };
}

export function parseBatchFile(contents: string): ParsedBatchLine[] {
  const parsed: ParsedBatchLine[] = [];
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const item = parseBatchLine(JSON.parse(trimmed) as unknown);
    if (item) parsed.push(item);
  }
  return parsed;
}
