"use client";

import { PersonNameAssignField } from "@/components/people/person-name-assign-field";
import { personDisplayName } from "@/lib/people/anonymous-person-label";
import { cn } from "@/lib/utils";
import type { ImmichAssetFace, ImmichPerson } from "@/lib/immich/types";

type ReviewPeopleProps = {
  assetId: string;
  faces: ImmichAssetFace[];
  selectedFaceId: string | null;
  emphasizedFaceId: string | null;
  onSelectFaceId: (faceId: string | null) => void;
  onHoverFaceId: (faceId: string | null) => void;
  onPersonAssigned: (faceId: string, person: ImmichPerson) => void;
};

function isUnknown(face: ImmichAssetFace): boolean {
  return !face.person?.name?.trim();
}

export function ReviewPeople({
  assetId,
  faces,
  selectedFaceId,
  emphasizedFaceId,
  onSelectFaceId,
  onHoverFaceId,
  onPersonAssigned,
}: ReviewPeopleProps) {
  const selected = faces.find((f) => f.id === selectedFaceId) ?? null;
  const assigningUnknown = selected ? isUnknown(selected) : false;

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">People</h2>
      {faces.length === 0 ? (
        <p className="text-sm text-muted-foreground">No faces in this photo.</p>
      ) : (
        <ul className="space-y-1">
          {faces.map((face) => {
            const unknown = isUnknown(face);
            const label = personDisplayName(face.person, "Unknown");
            const selected = selectedFaceId === face.id;
            const active = emphasizedFaceId === face.id;
            return (
              <li key={face.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onMouseEnter={() => onHoverFaceId(face.id)}
                  onMouseLeave={() => onHoverFaceId(null)}
                  onClick={() => onSelectFaceId(selected ? null : face.id)}
                  className={cn(
                    "w-full rounded-md px-2 py-1.5 text-left text-sm",
                    active
                      ? "bg-accent text-foreground ring-1 ring-amber-400"
                      : "hover:bg-muted/70",
                    unknown && !active && "italic text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {assigningUnknown && selected ? (
        <div className="pt-1">
          <label
            htmlFor="reviewer-name-person"
            className="mb-1.5 block text-sm font-medium"
          >
            Name this person
          </label>
          <PersonNameAssignField
            faceId={selected.id}
            assetId={assetId}
            inputId="reviewer-name-person"
            className="w-full rounded-md"
            onCancel={() => onSelectFaceId(null)}
            onAssigned={(person) => onPersonAssigned(selected.id, person)}
          />
        </div>
      ) : null}
    </section>
  );
}
