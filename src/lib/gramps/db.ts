import "server-only";
import { Pool } from "pg";
import { requireGrampsEnv } from "@/lib/gramps/env";

let pool: Pool | undefined;

export function familyIntegrationPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: requireGrampsEnv().databaseUrl });
  }
  return pool;
}
