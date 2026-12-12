import { SectionPage, sectionMetadata } from "../section-page";

export const metadata = sectionMetadata("modes");

export default function ModesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SectionPage sectionKey="modes" searchParams={searchParams} />;
}
