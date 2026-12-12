import { workshopJson } from "./http";
import { normalizeWorkshopStatus } from "./normalize";
import type { WorkshopStatus } from "./types";

/** R8: public kill-switch status. Missing fields are read as "enabled" so an old Service never blocks the UI. */
export async function getWorkshopStatus(): Promise<WorkshopStatus> {
  return normalizeWorkshopStatus(await workshopJson<Partial<WorkshopStatus>>("/status", {}, false));
}
