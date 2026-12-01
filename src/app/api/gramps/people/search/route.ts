import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGrampsEnv } from "@/lib/gramps/env";
import { grampsError } from "@/lib/gramps/http";
import { searchCatalogue } from "@/lib/gramps/service";

const querySchema = z.object({
  name: z.string().min(1),
});

export async function GET(request: Request) {
  try {
    requireGrampsEnv();
    const url = new URL(request.url);
    const query = querySchema.parse({ name: url.searchParams.get("name") });
    return NextResponse.json(await searchCatalogue(query.name));
  } catch (error) {
    return grampsError(error);
  }
}
