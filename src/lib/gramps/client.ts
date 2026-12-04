import "server-only";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { requireGrampsEnv } from "@/lib/gramps/env";

export class GrampsApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "GrampsApiError";
  }
}

type TokenCache = { jwt: string; expiresAt: number };
let tokenCache: TokenCache | undefined;

function rawRequest(
  path: string,
  method: string,
  headers: Record<string, string>,
  body?: string,
): Promise<Response> {
  const env = requireGrampsEnv();
  return new Promise((resolve, reject) => {
    const url = new URL(path, env.apiBaseUrl);
    const finalHeaders: Record<string, string> = { ...headers, Host: env.apiHost };
    if (body) finalHeaders["Content-Length"] = String(Buffer.byteLength(body));
    const transport = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = transport(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method,
        headers: finalHeaders,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        res.on("end", () => {
          resolve(
            new Response(Buffer.concat(chunks).toString("utf8"), {
              status: res.statusCode ?? 500,
            }),
          );
        });
      },
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function accessToken(): Promise<string> {
  const env = requireGrampsEnv();
  if (env.apiToken.split(".").length === 3) return env.apiToken;
  if (tokenCache && tokenCache.expiresAt > Date.now()) return tokenCache.jwt;
  const res = await rawRequest(
    "/api/token/sync/",
    "POST",
    { "Content-Type": "application/json", Accept: "application/json" },
    JSON.stringify({ token: env.apiToken }),
  );
  if (!res.ok) {
    throw new GrampsApiError(
      `Gramps token exchange failed (${res.status})`,
      res.status,
    );
  }
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) {
    throw new GrampsApiError("Gramps token exchange returned no access token", 502);
  }
  tokenCache = { jwt: body.access_token, expiresAt: Date.now() + 10 * 60 * 1000 };
  return body.access_token;
}

async function grampsFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = await accessToken();
  const body = typeof init?.body === "string" ? init.body : undefined;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
  if (body) headers["Content-Type"] = "application/json";
  return rawRequest(path, init?.method ?? "GET", headers, body);
}

async function grampsJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await grampsFetch(path, init);
  if (!res.ok) {
    const text = await res.text();
    throw new GrampsApiError(
      text.slice(0, 400) || `Gramps ${path} failed (${res.status})`,
      res.status,
    );
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export type GrampsRecord = Record<string, unknown> & {
  handle?: string;
  gramps_id?: string;
};

export const IMMICH_PERSON_ATTRIBUTE = "Immich person ID";

export async function findMediaByPath(path: string): Promise<GrampsRecord | null> {
  const listed = await grampsJson<GrampsRecord[]>("/api/media/?pagesize=500&page=1");
  return listed.find((item) => item.path === path) ?? null;
}

export async function createObject(body: GrampsRecord): Promise<GrampsRecord> {
  const transaction = await grampsJson<
    Array<{ type?: string; handle?: string; new?: GrampsRecord }>
  >("/api/objects/", {
    method: "POST",
    body: JSON.stringify([body]),
  });
  const added =
    transaction.find((item) => item.type === "add" && item.new) ?? transaction[0];
  const record = { ...(added?.new ?? {}) };
  if (!record.handle && added?.handle) record.handle = added.handle;
  return record;
}

export async function getPerson(handle: string): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/people/${handle}`);
}

export async function putPerson(
  handle: string,
  body: GrampsRecord,
): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/people/${handle}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function deletePerson(handle: string): Promise<void> {
  await grampsJson<void>(`/api/people/${handle}`, { method: "DELETE" });
}

export type GrampsSearchHit = {
  handle: string;
  displayName: string;
  grampsId: string;
};

export async function searchPeople(query: string): Promise<GrampsSearchHit[]> {
  const params = new URLSearchParams({
    query,
    page: "1",
    pagesize: "20",
    type: "person",
  });
  const hits = await grampsJson<
    Array<{ handle?: string; object?: GrampsRecord }>
  >(`/api/search/?${params.toString()}`);
  const fromIndex = hits
    .map((hit) => {
      const handle = hit.handle ?? hit.object?.handle;
      if (!handle) return null;
      return {
        handle,
        displayName: personDisplayName(hit.object ?? {}),
        grampsId: typeof hit.object?.gramps_id === "string" ? hit.object.gramps_id : "",
      };
    })
    .filter((hit): hit is GrampsSearchHit => hit != null && hit.displayName.length > 0);
  if (fromIndex.length > 0) return fromIndex;

  const needle = query.trim().toLowerCase();
  const listed = await grampsJson<GrampsRecord[]>(
    "/api/people/?pagesize=200&page=1",
  );
  return listed
    .map((person) => ({
      handle: person.handle ?? "",
      displayName: personDisplayName(person),
      grampsId: typeof person.gramps_id === "string" ? person.gramps_id : "",
    }))
    .filter(
      (person) =>
        person.handle && person.displayName.toLowerCase().includes(needle),
    );
}

/** Exact Gramps id or handle match across listed people, when search did not return the row. */
export async function findListedPerson(id: string): Promise<GrampsRecord | null> {
  const needle = id.trim().toLowerCase();
  if (!needle) return null;
  for (let page = 1; page <= 20; page += 1) {
    const listed = await grampsJson<GrampsRecord[]>(
      `/api/people/?pagesize=200&page=${page}`,
    );
    const found = listed.find((person) => {
      const grampsId =
        typeof person.gramps_id === "string" ? person.gramps_id.toLowerCase() : "";
      const handle = typeof person.handle === "string" ? person.handle.toLowerCase() : "";
      return grampsId === needle || handle === needle;
    });
    if (found?.handle) return found;
    if (listed.length < 200) return null;
  }
  return null;
}

export function personDisplayName(person: GrampsRecord): string {
  const primary = person.primary_name as
    | {
        first_name?: string;
        surname_list?: Array<{ surname?: string }>;
      }
    | undefined;
  const first = primary?.first_name?.trim() ?? "";
  const surname = primary?.surname_list?.[0]?.surname?.trim() ?? "";
  return [first, surname].filter(Boolean).join(" ") || "Unnamed";
}

export function splitName(name: string): { first: string; surname: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first: parts[0] ?? "", surname: "" };
  return { first: parts.slice(0, -1).join(" "), surname: parts[parts.length - 1] ?? "" };
}

export function attributeType(attr: unknown): string {
  if (!attr || typeof attr !== "object") return "";
  const type = (attr as { type?: unknown }).type;
  if (typeof type === "string") return type;
  if (type && typeof type === "object" && "string" in type) {
    const value = (type as { string?: unknown }).string;
    return typeof value === "string" ? value : "";
  }
  return "";
}

export function mediaRefHandle(ref: unknown): string | null {
  if (typeof ref === "string") return ref;
  if (!ref || typeof ref !== "object") return null;
  const record = ref as { ref?: unknown; handle?: unknown };
  if (typeof record.ref === "string") return record.ref;
  if (typeof record.handle === "string") return record.handle;
  return null;
}

export async function setImmichAttribute(
  handle: string,
  ownerId: string,
  personId: string | null,
): Promise<void> {
  const person = await getPerson(handle);
  const list = Array.isArray(person.attribute_list) ? [...person.attribute_list] : [];
  const rest = list.filter((attr) => attributeType(attr) !== IMMICH_PERSON_ATTRIBUTE);
  if (personId) {
    rest.push({
      _class: "Attribute",
      type: IMMICH_PERSON_ATTRIBUTE,
      value: `${ownerId}:${personId}`,
    });
  }
  person.attribute_list = rest;
  await putPerson(handle, person);
}

export async function attachMediaHandle(
  personHandle: string,
  mediaHandle: string,
): Promise<void> {
  const person = await getPerson(personHandle);
  const list = Array.isArray(person.media_list) ? [...person.media_list] : [];
  if (list.some((ref) => mediaRefHandle(ref) === mediaHandle)) return;
  list.push({ _class: "MediaRef", ref: mediaHandle });
  person.media_list = list;
  await putPerson(personHandle, person);
}

export async function detachMediaHandle(
  personHandle: string,
  mediaHandle: string,
): Promise<void> {
  const person = await getPerson(personHandle);
  const list = Array.isArray(person.media_list) ? person.media_list : [];
  person.media_list = list.filter((ref) => mediaRefHandle(ref) !== mediaHandle);
  await putPerson(personHandle, person);
}

export async function listGrampsRecords(path: string): Promise<GrampsRecord[]> {
  const all: GrampsRecord[] = [];
  const join = path.includes("?") ? "&" : "?";
  for (let page = 1; page <= 40; page += 1) {
    const chunk = await grampsJson<GrampsRecord[]>(
      `${path}${join}pagesize=200&page=${page}`,
    );
    if (!Array.isArray(chunk) || chunk.length === 0) break;
    all.push(...chunk);
    if (chunk.length < 200) break;
  }
  return all;
}

export async function getNote(handle: string): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/notes/${handle}`);
}

export async function putNote(
  handle: string,
  body: GrampsRecord,
): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/notes/${handle}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function getMediaObject(handle: string): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/media/${handle}`);
}

export async function putMediaObject(
  handle: string,
  body: GrampsRecord,
): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/media/${handle}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function getSource(handle: string): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/sources/${handle}`);
}

export async function putSource(
  handle: string,
  body: GrampsRecord,
): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/sources/${handle}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function getFamily(handle: string): Promise<GrampsRecord> {
  return grampsJson<GrampsRecord>(`/api/families/${handle}?profile=all`);
}

export async function getRelation(handleA: string, handleB: string): Promise<unknown> {
  try {
    return await grampsJson(`/api/relations/${handleA}/${handleB}`);
  } catch {
    return null;
  }
}
