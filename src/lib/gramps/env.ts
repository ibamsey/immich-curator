import "server-only";

export type GrampsEnv = {
  databaseUrl: string;
  apiToken: string;
  apiBaseUrl: string;
  apiHost: string;
};

export function requireGrampsEnv(): GrampsEnv {
  const databaseUrl = process.env.FAMILY_INTEGRATION_DATABASE_URL?.trim();
  const apiToken = process.env.GRAMPS_API_TOKEN?.trim();
  if (!databaseUrl || !apiToken) {
    throw new Error(
      "FAMILY_INTEGRATION_DATABASE_URL and GRAMPS_API_TOKEN are required",
    );
  }
  return {
    databaseUrl,
    apiToken,
    apiBaseUrl: process.env.GRAMPS_API_BASE_URL?.trim() || "http://127.0.0.1:8080",
    apiHost: process.env.GRAMPS_API_HOST?.trim() || "family.bamsey.uk",
  };
}
