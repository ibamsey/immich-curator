import { NextResponse } from "next/server";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { linkedPersonIds } from "@/lib/gramps/service";

export async function GET() {
  try {
    requireGrampsEnv();
    return NextResponse.json({ personIds: await linkedPersonIds() });
  } catch (error) {
    return grampsError(error);
  }
}
