import { NextResponse } from "next/server";
import { z } from "zod";
import { updateInvestigationSchema } from "@/lib/deduction/investigation-schema";
import {
  activateInvestigation,
  deleteInvestigation,
  getInvestigation,
  updateInvestigation,
} from "@/lib/deduction/scope";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const investigation = await getInvestigation(id);
    if (!investigation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(investigation);
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Failed to load investigation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const parsed = updateInvestigationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: z.prettifyError(parsed.error) },
        { status: 400 },
      );
    }
    if (parsed.data.brief) {
      const updated = await updateInvestigation(id, parsed.data.brief);
      if (!updated) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
    }
    if (parsed.data.activate) {
      const activated = await activateInvestigation(id);
      if (!activated) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json(activated);
    }
    const investigation = await getInvestigation(id);
    if (!investigation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(investigation);
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Failed to update investigation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const deleted = await deleteInvestigation(id);
    if (!deleted) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Failed to delete investigation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
