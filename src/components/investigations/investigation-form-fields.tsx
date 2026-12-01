"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  addEmptyCustodian,
  addEmptyFamily,
  addEmptyKnownForm,
  addEmptyPlace,
  type InvestigationFormState,
} from "@/lib/deduction/investigation-form";

const fieldClass =
  "w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

const textareaClass = cn(fieldClass, "min-h-20 resize-y");

function Field({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn("block space-y-1", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 border-b border-border/60 pb-6 last:border-b-0 last:pb-0">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

type InvestigationFormFieldsProps = {
  form: InvestigationFormState;
  onChange: (next: InvestigationFormState) => void;
};

export function InvestigationFormFields({
  form,
  onChange,
}: InvestigationFormFieldsProps) {
  function patch(partial: Partial<InvestigationFormState>) {
    onChange({ ...form, ...partial });
  }

  return (
    <div className="space-y-6">
      <Section title="Brief" description="A name for the investigation and anything else that does not fit below.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" htmlFor="investigation-title" className="sm:col-span-2">
            <input
              id="investigation-title"
              value={form.title}
              onChange={(e) => patch({ title: e.target.value })}
              className={fieldClass}
              required
            />
          </Field>
          <Field label="From year" htmlFor="investigation-from">
            <input
              id="investigation-from"
              inputMode="numeric"
              value={form.datesFrom}
              onChange={(e) => patch({ datesFrom: e.target.value })}
              className={fieldClass}
              placeholder="1900"
            />
          </Field>
          <Field label="To year" htmlFor="investigation-to">
            <input
              id="investigation-to"
              inputMode="numeric"
              value={form.datesTo}
              onChange={(e) => patch({ datesTo: e.target.value })}
              className={fieldClass}
              placeholder="1950"
            />
          </Field>
          <Field label="Notes" htmlFor="investigation-notes" className="sm:col-span-2">
            <textarea
              id="investigation-notes"
              value={form.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              className={cn(textareaClass, "min-h-28")}
            />
          </Field>
        </div>
      </Section>

      <Section
        title="Families"
        description="Surnames, and tree people to start from (Gramps ID or handle)."
      >
        <div className="space-y-2">
          {form.families.map((row, index) => (
            <div key={`family-${index}`} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <input
                aria-label={`Family surname ${index + 1}`}
                placeholder="Surname"
                value={row.surname}
                onChange={(e) => {
                  const families = form.families.map((item, i) =>
                    i === index ? { ...item, surname: e.target.value } : item,
                  );
                  patch({ families });
                }}
                className={fieldClass}
              />
              <input
                aria-label={`Family anchors ${index + 1}`}
                placeholder="Anchors, comma-separated"
                value={row.anchors}
                onChange={(e) => {
                  const families = form.families.map((item, i) =>
                    i === index ? { ...item, anchors: e.target.value } : item,
                  );
                  patch({ families });
                }}
                className={fieldClass}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={form.families.length <= 1}
                onClick={() =>
                  patch({
                    families: form.families.filter((_, i) => i !== index),
                  })
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(addEmptyFamily(form))}
          >
            Add family
          </Button>
        </div>
      </Section>

      <Section
        title="Places"
        description="A region needs the towns or counties it covers — the tree has no place hierarchy."
      >
        <div className="space-y-2">
          {form.places.map((row, index) => (
            <div key={`place-${index}`} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <input
                aria-label={`Place name ${index + 1}`}
                placeholder="Name"
                value={row.name}
                onChange={(e) => {
                  const places = form.places.map((item, i) =>
                    i === index ? { ...item, name: e.target.value } : item,
                  );
                  patch({ places });
                }}
                className={fieldClass}
              />
              <input
                aria-label={`Place includes ${index + 1}`}
                placeholder="Includes, comma-separated"
                value={row.includes}
                onChange={(e) => {
                  const places = form.places.map((item, i) =>
                    i === index ? { ...item, includes: e.target.value } : item,
                  );
                  patch({ places });
                }}
                className={fieldClass}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={form.places.length <= 1}
                onClick={() =>
                  patch({ places: form.places.filter((_, i) => i !== index) })
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(addEmptyPlace(form))}
          >
            Add place
          </Button>
        </div>
      </Section>

      <Section title="Collections" description="Albums, tags, or specific photographs.">
        <div className="grid gap-3">
          <Field label="Tags" htmlFor="investigation-tags">
            <input
              id="investigation-tags"
              value={form.tagValues}
              onChange={(e) => patch({ tagValues: e.target.value })}
              className={fieldClass}
              placeholder="archive/bag/orange/pouch6"
            />
          </Field>
          <Field label="Album IDs" htmlFor="investigation-albums">
            <input
              id="investigation-albums"
              value={form.albumIds}
              onChange={(e) => patch({ albumIds: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Asset IDs" htmlFor="investigation-assets">
            <input
              id="investigation-assets"
              value={form.collectionAssetIds}
              onChange={(e) => patch({ collectionAssetIds: e.target.value })}
              className={fieldClass}
            />
          </Field>
        </div>
      </Section>

      <Section title="Custodians" description="Whose pouch or batch this was, and who wrote the captions.">
        <div className="space-y-3">
          {form.custodians.map((row, index) => (
            <div
              key={`custodian-${index}`}
              className="grid gap-2 rounded-md border border-border/70 p-3 sm:grid-cols-2"
            >
              <Field label="Container" className="sm:col-span-2">
                <input
                  value={row.container}
                  onChange={(e) => {
                    const custodians = form.custodians.map((item, i) =>
                      i === index ? { ...item, container: e.target.value } : item,
                    );
                    patch({ custodians });
                  }}
                  className={fieldClass}
                />
              </Field>
              <Field label="Kept by">
                <input
                  value={row.keptBy}
                  onChange={(e) => {
                    const custodians = form.custodians.map((item, i) =>
                      i === index ? { ...item, keptBy: e.target.value } : item,
                    );
                    patch({ custodians });
                  }}
                  className={fieldClass}
                />
              </Field>
              <Field label="Annotated by">
                <input
                  value={row.annotatedBy}
                  onChange={(e) => {
                    const custodians = form.custodians.map((item, i) =>
                      i === index ? { ...item, annotatedBy: e.target.value } : item,
                    );
                    patch({ custodians });
                  }}
                  className={fieldClass}
                />
              </Field>
              <Field label="Note" className="sm:col-span-2">
                <input
                  value={row.note}
                  onChange={(e) => {
                    const custodians = form.custodians.map((item, i) =>
                      i === index ? { ...item, note: e.target.value } : item,
                    );
                    patch({ custodians });
                  }}
                  className={fieldClass}
                />
              </Field>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={form.custodians.length <= 1}
                  onClick={() =>
                    patch({
                      custodians: form.custodians.filter((_, i) => i !== index),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(addEmptyCustodian(form))}
          >
            Add custodian
          </Button>
        </div>
      </Section>

      <Section title="Correspondence">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.correspondenceInclude}
              onChange={(e) => patch({ correspondenceInclude: e.target.checked })}
            />
            Include letters and postcards
          </label>
          <Field label="Document tags" htmlFor="investigation-doc-tags">
            <input
              id="investigation-doc-tags"
              value={form.documentTags}
              onChange={(e) => patch({ documentTags: e.target.value })}
              className={fieldClass}
              placeholder="Letter, Postcard"
            />
          </Field>
          <Field label="Known correspondents" htmlFor="investigation-correspondents">
            <input
              id="investigation-correspondents"
              value={form.knownCorrespondents}
              onChange={(e) => patch({ knownCorrespondents: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Kept by" htmlFor="investigation-corr-kept">
            <input
              id="investigation-corr-kept"
              value={form.correspondenceKeptBy}
              onChange={(e) => patch({ correspondenceKeptBy: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Transcripts" htmlFor="investigation-transcripts">
            <input
              id="investigation-transcripts"
              value={form.transcripts}
              onChange={(e) => patch({ transcripts: e.target.value })}
              className={fieldClass}
            />
          </Field>
        </div>
      </Section>

      <Section title="Names" description="How names were typed, and known short forms.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Typed by" htmlFor="investigation-typed-by" className="sm:col-span-2">
            <input
              id="investigation-typed-by"
              value={form.namesTypedBy}
              onChange={(e) => patch({ namesTypedBy: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Bare bracket" htmlFor="investigation-bracket">
            <select
              id="investigation-bracket"
              value={form.bareBracket}
              onChange={(e) => patch({ bareBracket: e.target.value })}
              className={fieldClass}
            >
              <option value="">Unset (flag only)</option>
              <option value="nickname">Usually a nickname</option>
              <option value="maiden">Maiden name</option>
              <option value="uncertain">Uncertain</option>
              <option value="flag">Flag only</option>
            </select>
          </Field>
          <Field label="Trailing ?" htmlFor="investigation-qmark">
            <select
              id="investigation-qmark"
              value={form.trailingQuestionMark}
              onChange={(e) => patch({ trailingQuestionMark: e.target.value })}
              className={fieldClass}
            >
              <option value="">Unset (identity in doubt)</option>
              <option value="identity">Identity in doubt</option>
              <option value="spelling">Spelling in doubt</option>
              <option value="flag">Flag only</option>
            </select>
          </Field>
        </div>
        <div className="mt-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Known forms</p>
          {form.knownForms.map((row, index) => (
            <div key={`form-${index}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input
                aria-label={`Known form ${index + 1}`}
                placeholder="Ned"
                value={row.form}
                onChange={(e) => {
                  const knownForms = form.knownForms.map((item, i) =>
                    i === index ? { ...item, form: e.target.value } : item,
                  );
                  patch({ knownForms });
                }}
                className={fieldClass}
              />
              <input
                aria-label={`Known form person ${index + 1}`}
                placeholder="I0099 or person"
                value={row.person}
                onChange={(e) => {
                  const knownForms = form.knownForms.map((item, i) =>
                    i === index ? { ...item, person: e.target.value } : item,
                  );
                  patch({ knownForms });
                }}
                className={fieldClass}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={form.knownForms.length <= 1}
                onClick={() =>
                  patch({
                    knownForms: form.knownForms.filter((_, i) => i !== index),
                  })
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(addEmptyKnownForm(form))}
          >
            Add known form
          </Button>
        </div>
      </Section>

      <Section title="Leave out">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Asset IDs to ignore" htmlFor="investigation-exclude-assets" className="sm:col-span-2">
            <input
              id="investigation-exclude-assets"
              value={form.excludeAssetIds}
              onChange={(e) => patch({ excludeAssetIds: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Person IDs to ignore" htmlFor="investigation-exclude-people">
            <input
              id="investigation-exclude-people"
              value={form.excludePersonIds}
              onChange={(e) => patch({ excludePersonIds: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Max faces per asset" htmlFor="investigation-max-faces">
            <input
              id="investigation-max-faces"
              inputMode="numeric"
              value={form.maxFacesPerAsset}
              onChange={(e) => patch({ maxFacesPerAsset: e.target.value })}
              className={fieldClass}
              placeholder="25"
            />
          </Field>
        </div>
      </Section>

      <Section title="Policy">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Living people" htmlFor="investigation-living" className="sm:col-span-2">
            <input
              id="investigation-living"
              value={form.livingPeople}
              onChange={(e) => patch({ livingPeople: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Letters" htmlFor="investigation-letters">
            <input
              id="investigation-letters"
              value={form.letters}
              onChange={(e) => patch({ letters: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Private people" htmlFor="investigation-private">
            <input
              id="investigation-private"
              value={form.privatePeople}
              onChange={(e) => patch({ privatePeople: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Create tree records for" htmlFor="investigation-create-tree" className="sm:col-span-2">
            <input
              id="investigation-create-tree"
              value={form.createTreeRecordsFor}
              onChange={(e) => patch({ createTreeRecordsFor: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.externalImageUpload}
              onChange={(e) => patch({ externalImageUpload: e.target.checked })}
            />
            Allow sending photographs to outside search services
          </label>
        </div>
      </Section>
    </div>
  );
}
