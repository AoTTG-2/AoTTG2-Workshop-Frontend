"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { getWorkshopStatus, serviceDisabledCode, type WorkshopStatus } from "@/lib/api/workshop";
import { publishBlockReason, uploadBlockReason } from "./status";

export const workshopStatusQueryKey = ["workshop", "status"] as const;

/** R24: shared kill-switch status. Refreshes every 30 s (the Service caches for at most 15 s). */
export function useWorkshopStatus() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: workshopStatusQueryKey,
    queryFn: getWorkshopStatus,
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: 1,
  });
  const status: WorkshopStatus | null = query.data ?? null;

  /** Call from an `onError` handler: a 503 with `code` means our cached status is stale. */
  const noteError = useCallback(
    (error: unknown) => {
      if (serviceDisabledCode(error)) void queryClient.invalidateQueries({ queryKey: workshopStatusQueryKey });
    },
    [queryClient],
  );

  return {
    status,
    uploadBlockReason: (assetType?: string | null) => uploadBlockReason(status, assetType),
    publishBlockReason: (assetType?: string | null) => publishBlockReason(status, assetType),
    noteError,
  };
}
