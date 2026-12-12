import { FileWarning, MessageCircle, UserRound } from "lucide-react";
import type { WorkshopReport } from "@/lib/api/workshop";
import { EmptyPanel, LoadingPanel, listItemClass } from "./Common";
import { targetTitle } from "../utils";

const staleHours = 48;

export function ReportList({ reports, selectedId, loading, error, onSelect }: { reports: WorkshopReport[]; selectedId: string | null; loading: boolean; error: boolean; onSelect: (id: string) => void }) {
  if (loading) return <LoadingPanel />;
  if (error) return <EmptyPanel title="Reports unavailable" text="Could not load moderation reports." />;
  if (!reports.length) return <EmptyPanel title="Nothing here" text="No reports match this status and type." />;
  return (
    <div className="grid content-start gap-2">
      {reports.map((report) => {
        const hours = ageHours(report.createdAt);
        const stale = report.status === "open" && hours >= staleHours;
        return (
          <button key={report.id} type="button" aria-current={selectedId === report.id ? "true" : undefined} className={listItemClass(selectedId === report.id)} onClick={() => onSelect(report.id)}>
            <span className="flex min-w-0 items-start gap-2.5">
              <span className="mt-0.5 shrink-0 text-muted-foreground" title={report.targetType}>{typeIcon(report.targetType)}</span>
              <span className="grid min-w-0 flex-1 gap-1.5">
                <span className="line-clamp-2 break-words font-primary text-sm uppercase leading-snug [overflow-wrap:anywhere]">{targetTitle(report)}</span>
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span className="max-w-full truncate bg-muted px-1.5 py-0.5 font-semibold uppercase">{report.reason}</span>
                  <span className={stale ? "font-semibold text-amber-400" : ""} title={new Date(report.createdAt).toLocaleString()}>{formatAge(hours)}</span>
                </span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function typeIcon(targetType: string) {
  if (targetType === "comment") return <MessageCircle className="h-4 w-4" aria-hidden="true" />;
  if (targetType === "account") return <UserRound className="h-4 w-4" aria-hidden="true" />;
  return <FileWarning className="h-4 w-4" aria-hidden="true" />;
}

function ageHours(value: string) {
  return Math.max(0, (Date.now() - new Date(value).getTime()) / 3_600_000);
}

function formatAge(hours: number) {
  if (hours < 1) return "Just now";
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
