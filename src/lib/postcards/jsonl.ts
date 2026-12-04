import { PROMPT_TEXT } from "@/lib/postcards/prompt";

export type BatchRequestLine = {
  custom_id: string;
  method: "POST";
  url: "/v1/responses";
  body: {
    model: string;
    input: [
      {
        role: "user";
        content: [
          { type: "input_text"; text: string },
          { type: "input_image"; image_url: string },
        ];
      },
    ];
  };
};

export function buildBatchLine(
  requestId: string,
  model: string,
  imageDataUrl: string,
): BatchRequestLine {
  return {
    custom_id: requestId,
    method: "POST",
    url: "/v1/responses",
    body: {
      model,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: PROMPT_TEXT },
            { type: "input_image", image_url: imageDataUrl },
          ],
        },
      ],
    },
  };
}

export const BATCH_BYTE_LIMIT = 200 * 1024 * 1024;

export function assertJsonlSize(jsonl: string): void {
  const bytes = Buffer.byteLength(jsonl);
  if (bytes > BATCH_BYTE_LIMIT) {
    throw new Error(
      `Batch JSONL is ${bytes} bytes, over the 200 MB limit`,
    );
  }
}
