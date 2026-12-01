import { NextResponse } from "next/server";
import { z } from "zod";
import { createInvestigationSchema } from "@/lib/deduction/investigation-schema";
import {
  createInvestigation,
  listInvestigations,
} from "@/lib/deduction/scope";

export async function GET() {
  try {
    const investigations = await listInvestigations();
    return NextResponse.json({ investigations });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Failed to list investigations";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = createInvestigationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: z.prettifyError(parsed.error) },
        { status: 400 },
      );
    }
    const investigation = await createInvestigation(
      parsed.data.brief,
      parsed.data.activate ?? false,
    );
    return NextResponse.json(investigation, { status: 201 });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Failed to create investigation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
