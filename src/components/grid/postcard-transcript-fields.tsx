import {
  TRANSCRIPT_FIELD_LABELS,
  type TranscriptSections,
} from "@/lib/postcards/sections";

export function PostcardTranscriptFields({
  sections,
}: {
  sections: TranscriptSections;
}) {
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h2 className="text-sm font-medium">Transcription</h2>
      {TRANSCRIPT_FIELD_LABELS.map((field) => (
        <div key={field.key} className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {field.label}
          </p>
          <p className="whitespace-pre-wrap text-sm">{sections[field.key]}</p>
        </div>
      ))}
    </section>
  );
}
