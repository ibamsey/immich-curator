export function toolOk<T extends object>(
  data: T,
  extra?: Array<{ type: "image"; data: string; mimeType: string }>,
): {
  content: Array<
    { type: "text"; text: string } | { type: "image"; data: string; mimeType: string }
  >;
  structuredContent: T;
} {
  return {
    content: [
      { type: "text", text: JSON.stringify(data, null, 2) },
      ...(extra ?? []),
    ],
    structuredContent: data,
  };
}

export function toolErr(error: unknown): {
  content: [{ type: "text"; text: string }];
  isError: true;
} {
  const message = error instanceof Error ? error.message : String(error);
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

export async function runTool<T extends object>(
  fn: () => Promise<T>,
  extra?: (data: T) => Array<{ type: "image"; data: string; mimeType: string }> | undefined,
): Promise<
  | ReturnType<typeof toolOk<T>>
  | ReturnType<typeof toolErr>
> {
  try {
    const data = await fn();
    return toolOk(data, extra?.(data));
  } catch (error) {
    return toolErr(error);
  }
}
