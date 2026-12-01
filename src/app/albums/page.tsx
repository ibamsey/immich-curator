import { redirectToCurator } from "@/lib/legacy-curator-redirect";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const instant = false;

export default function LegacyAlbumsPage({ searchParams }: PageProps) {
  return redirectToCurator("albums", searchParams);
}
