import { redirectToCurator } from "@/lib/legacy-curator-redirect";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const instant = false;

export default function LegacyLocationsPage({ searchParams }: PageProps) {
  return redirectToCurator("locations", searchParams);
}
