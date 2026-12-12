import { SectionPage, sectionMetadata } from "../section-page";

export const metadata = sectionMetadata("characters");

export default function CharactersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SectionPage sectionKey="characters" searchParams={searchParams} />;
}
