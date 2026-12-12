import { SectionPage, sectionMetadata } from "../section-page";

export const metadata = sectionMetadata("addons");

export default function AddonsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SectionPage sectionKey="addons" searchParams={searchParams} />;
}
