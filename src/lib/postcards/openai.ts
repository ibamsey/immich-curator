const OPENAI = "https://api.openai.com/v1";

export function requireOpenAiKey(): string {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to .env.local before a real submit.",
    );
  }
  return key;
}

async function openai(path: string, init: RequestInit): Promise<Response> {
  const key = requireOpenAiKey();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${key}`);
  const res = await fetch(`${OPENAI}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI ${path} failed (${res.status}): ${text.slice(0, 400)}`);
  }
  return res;
}

/** One Responses API call. Used by `--sync` so a test does not wait for the batch window. */
export async function createResponse(body: unknown): Promise<unknown> {
  const res = await openai("/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function uploadBatchFile(jsonl: string): Promise<string> {
  const body = new FormData();
  body.append("purpose", "batch");
  body.append(
    "file",
    new Blob([jsonl], { type: "application/jsonl" }),
    "postcards.jsonl",
  );
  const res = await openai("/files", { method: "POST", body });
  const json = (await res.json()) as { id?: string };
  if (!json.id) throw new Error("OpenAI file upload returned no id");
  return json.id;
}

export async function createBatch(inputFileId: string): Promise<string> {
  const res = await openai("/batches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input_file_id: inputFileId,
      endpoint: "/v1/responses",
      completion_window: "24h",
    }),
  });
  const json = (await res.json()) as { id?: string };
  if (!json.id) throw new Error("OpenAI batch create returned no id");
  return json.id;
}

export type OpenAiBatch = {
  id: string;
  status: string;
  output_file_id: string | null;
  error_file_id: string | null;
};

export async function getBatch(batchId: string): Promise<OpenAiBatch> {
  const res = await openai(`/batches/${batchId}`, { method: "GET" });
  const json = (await res.json()) as OpenAiBatch;
  return json;
}

export async function downloadFile(fileId: string): Promise<string> {
  const res = await openai(`/files/${fileId}/content`, { method: "GET" });
  return res.text();
}
