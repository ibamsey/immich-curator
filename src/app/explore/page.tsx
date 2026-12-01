import { redirectToCurator } from "@/lib/legacy-curator-redirect";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const instant = false;

export default function LegacyExplorePage({ searchParams }: PageProps) {
  return redirectToCurator("explore", searchParams);
}
