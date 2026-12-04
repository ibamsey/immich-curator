import { NextResponse } from "next/server";
import { z } from "zod";
import { LinkConflictError } from "@/lib/gramps/service";
import { UncertainPersonNameError } from "@/lib/people/gramps-person-from-name";

export function grampsError(error: unknown) {
  if (error instanceof z.ZodError) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  if (error instanceof LinkConflictError) {
    return NextResponse.json({ message: error.message }, { status: 409 });
  }
  if (error instanceof UncertainPersonNameError) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : "Gramps request failed";
  const missing = message.includes("FAMILY_INTEGRATION_DATABASE_URL");
  return NextResponse.json({ message }, { status: missing ? 503 : 502 });
}
