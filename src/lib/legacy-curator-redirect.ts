import { redirect } from "next/navigation";

/** Legacy `/explore` etc. — blocking is fine; these only 302 to `/curator/*`. */

export async function redirectToCurator(
  segment: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<never> {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string" && v) q.set(k, v);
  }
  const qs = q.toString();
  redirect(qs ? `/curator/${segment}?${qs}` : `/curator/${segment}`);
}
