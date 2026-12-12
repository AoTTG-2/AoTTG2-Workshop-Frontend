import { SectionPage, sectionMetadata } from "../section-page";

export const metadata = sectionMetadata("experiences");

export default function ExperiencesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SectionPage sectionKey="experiences" searchParams={searchParams} />;
}
