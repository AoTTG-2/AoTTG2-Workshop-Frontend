"use client";

import { AlertTriangle } from "lucide-react";
import { statusBannerText } from "@/lib/workshop/status";
import { useWorkshopStatus } from "@/lib/workshop/useWorkshopStatus";

/** R24: site-wide notice whenever uploads, publishing or a type is turned off. */
export function WorkshopStatusBanner() {
  const { status } = useWorkshopStatus();
  const text = statusBannerText(status);
  if (!text) return null;

  return (
    <div role="status" className="flex items-start gap-3 border-b border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 lg:px-8">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
      <p className="text-pretty">{text}</p>
    </div>
  );
}
