import { SHORT_FORMS } from "@/lib/people/parse-person-name";
import { listReferences, upsertReference } from "@/lib/deduction/ledger";

let seeded = false;

export async function ensureNameForms(): Promise<void> {
  if (seeded) return;
  const existing = await listReferences("name-form").catch(() => []);
  if (existing.length === 0) {
    for (const [form, full] of Object.entries(SHORT_FORMS)) {
      await upsertReference({
        kind: "name-form",
        key: form,
        value: { form, full, sort: "general" },
        sources: [{ title: "Common English short forms", url: null }],
      });
    }
  }
  seeded = true;
}
