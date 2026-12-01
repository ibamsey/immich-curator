import { NextResponse } from "next/server";
import { getInvestigationFindings } from "@/lib/deduction/findings";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const all = new URL(request.url).searchParams.get("all") === "1";
    const findings = await getInvestigationFindings(id, { all });
    if (!findings) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(findings);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load findings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
