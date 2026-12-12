import type { Metadata } from "next";
import AppFrame from "../app-frame";
import { absoluteUrl, safeJsonLd } from "../../lib/seo";
import { loadDiscoverData } from "../../lib/workshop/discover";
import { DiscoverView } from "./discover-view";

export const metadata: Metadata = {
  title: "Discover | AoTTG2 Workshop",
  description: "Discover featured, trending, and new AoTTG2 Workshop skins, characters, maps, modes, addons and experiences.",
  alternates: { canonical: "/discover" },
};

export const revalidate = 300;

export default async function DiscoverPage() {
  const data = await loadDiscoverData();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "AoTTG2 Workshop Discover",
    url: absoluteUrl("/discover"),
    description: "Featured, trending, and new AoTTG2 Workshop skins, characters, maps, modes, addons and experiences.",
    hasPart: [
      "Featured Gameplay",
      "Featured Skins",
      "Trending Gameplay",
      "Trending Skins",
      "New Gameplay",
      "New Skins",
    ],
  };

  return (
    <AppFrame>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <DiscoverView data={data} />
    </AppFrame>
  );
}
