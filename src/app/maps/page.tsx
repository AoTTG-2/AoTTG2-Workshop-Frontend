import { SectionPage, sectionMetadata } from "../section-page";

export const metadata = sectionMetadata("maps");

export default function MapsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SectionPage sectionKey="maps" searchParams={searchParams} />;
}
