import { connection } from "next/server";
import { getPeopleInSharedScope } from "@/lib/immich/people";
import { resolveOperatorUserIdCached } from "@/lib/immich/users";
import { PeopleWorkspace } from "@/components/people/people-workspace";
import { peopleTabForSelection } from "@/lib/people/bucket-people";
import { loadShellContext } from "@/lib/server/shell-context";

type PeopleDataProps = {
  searchParams: Promise<{
    personId?: string;
    faceId?: string;
    tab?: "faces" | "duplicates" | string;
  }>;
};

export async function PeopleData({ searchParams }: PeopleDataProps) {
  await connection();
  const shell = await loadShellContext();
  const params = await searchParams;
  const initialPersonId = params.personId?.trim() || null;
  const initialFaceId = initialPersonId ? null : params.faceId?.trim() || null;
  const requestedTab = params.tab;

  let initialPeople: Awaited<
    ReturnType<typeof getPeopleInSharedScope>
  >["people"] = [];
  let initialSharedAlbumIds: string[] = [];
  let initialAssetCountByPerson: Record<string, number> = {};
  let loadError: string | null = null;

  try {
    const operatorUserId = await resolveOperatorUserIdCached();
    const data = await getPeopleInSharedScope(operatorUserId);
    initialPeople = data.people;
    initialSharedAlbumIds = data.sharedAlbumIds;
    initialAssetCountByPerson = data.assetCountByPerson;
  } catch (e) {
    loadError =
      e instanceof Error ? e.message : "Could not load people catalogue.";
  }

  return (
    <PeopleWorkspace
      shell={shell}
      initialPeople={initialPeople}
      initialSharedAlbumIds={initialSharedAlbumIds}
      initialAssetCountByPerson={initialAssetCountByPerson}
      loadError={loadError}
      initialTab={
        initialFaceId
          ? "faces"
          : peopleTabForSelection(
              initialPeople.find((person) => person.id === initialPersonId),
              requestedTab,
            )
      }
      initialSelectedPersonId={initialPersonId}
      initialFaceId={initialFaceId}
    />
  );
}
