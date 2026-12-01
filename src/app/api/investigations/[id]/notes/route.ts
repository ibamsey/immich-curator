import { NextResponse } from "next/server";
import { z } from "zod";
import { addInvestigationNote } from "@/lib/deduction/findings";

const noteSchema = z.object({
  statement: z.string().trim().min(1),
  kind: z.enum(["annotation", "testimony"]),
  subjects: z.array(z.object({ type: z.string().min(1), id: z.string().min(1) })).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const parsed = noteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 });
    }
    const note = await addInvestigationNote({
      scopeId: id,
      statement: parsed.data.statement,
      kind: parsed.data.kind,
      subjects: parsed.data.subjects ?? [],
    });
    return NextResponse.json(note, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to save note";
    const status = message === "Unknown investigation" ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
