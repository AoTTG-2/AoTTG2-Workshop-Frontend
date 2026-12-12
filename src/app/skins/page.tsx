import { SectionPage, sectionMetadata } from "../section-page";

export const metadata = sectionMetadata("skins");

export default function SkinsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SectionPage sectionKey="skins" searchParams={searchParams} />;
}
