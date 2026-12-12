import { Badge, Button, Input, Label, Textarea } from "@aottg2/ui";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, FileWarning, MessageCircle, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { getAccessToken } from "@/auth/storage";
import { useAuth } from "@/auth/useAuth";
import { canModerateAssets, canModerateComments, canResolveReports, canRestrictUsers } from "@/auth/workshopPermissions";
import { deleteWorkshopAsset, dismissModerationReport, hideModerationAsset, hideModerationComment, resolveModerationReport, restrictAuthAccount, type WorkshopReport } from "@/lib/api/workshop";
import { assetTypeLabel } from "@/lib/workshop/taxonomy";
import { toast } from "@/lib/toast";
import type { ReportAction } from "../types";
import { ConfirmDialog, DetailRow, EmptyPanel } from "./Common";
import { actorLabel, confirmDescription, confirmLabel, confirmTitle, defaultExpiryLocal, formatDate, parseSnapshot, snapshotValue, targetTitle } from "../utils";

type Decision = ReportAction | "dismiss";
type PermissionSource = Parameters<typeof canResolveReports>[0];

interface DecisionOption {
  id: Decision;
  title: string;
  outcome: string;
  undo: string;
  destructive?: boolean;
  confirm?: boolean;
}

export function ReportDetail({ report, note, onNote, onDone }: { report: WorkshopReport | null; note: string; onNote: (value: string) => void; onDone: () => void }) {
  const { profile, workshopUser } = useAuth();
  const permissionSource = workshopUser ?? profile;
  const token = getAccessToken();
  const snapshot = parseSnapshot(report?.snapshotJson);
  const options = report ? decisionOptions(report.targetType, permissionSource) : [];
  const [decision, setDecision] = useState<Decision>("dismiss");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restrictionReason, setRestrictionReason] = useState("");
  const [suspensionEnd, setSuspensionEnd] = useState(defaultExpiryLocal());
  const selected = options.find((option) => option.id === decision) ?? options[0];
  const needsNote = selected?.id !== "dismiss";
  const restricting = selected?.id === "ban-account" || selected?.id === "suspend-account";
  const missingNote = needsNote && !note.trim();
  const missingReason = restricting && !restrictionReason.trim();
  const canApply = Boolean(selected) && !missingNote && !missingReason;

  useEffect(() => {
    setDecision("dismiss");
    setRestrictionReason(report?.details || "");
    setSuspensionEnd(defaultExpiryLocal());
  }, [report?.id, report?.details]);

  const run = useMutation({
    mutationFn: async (action: Decision) => {
      if (!report || !token) return;
      const assetId = snapshotValue(snapshot, "publicId") || report.targetId;
      if (action === "hide-asset") await hideModerationAsset(assetId, token);
      if (action === "delete-asset") await deleteWorkshopAsset(assetId, token);
      if (action === "hide-comment") await hideModerationComment(report.targetId, token);
      if (action === "ban-account" || action === "suspend-account") {
        const expiresAt = action === "suspend-account" ? new Date(suspensionEnd) : null;
        if (expiresAt && (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date())) throw new Error("Choose a future suspension end time.");
        await restrictAuthAccount(token, report.targetOwnerAuthAccountId, { kind: action === "ban-account" ? "ban" : "suspension", reason: restrictionReason.trim(), expiresAt: expiresAt?.toISOString() ?? null });
      }
      if (action === "dismiss") await dismissModerationReport(report.id, token, note);
      else await resolveModerationReport(report.id, token, note);
    },
    onSuccess: (_, action) => {
      toast.success(action === "dismiss" ? "Report dismissed" : "Report resolved", { description: options.find((item) => item.id === action)?.undo });
      setConfirmOpen(false);
      onDone();
    },
    onError: (error) => toast.error("Moderation failed", { description: error instanceof Error ? error.message : "Try again." }),
  });

  if (!report) return <EmptyPanel title="Queue clear" text="Pick a report from the list, or switch status to review past decisions." />;

  function apply() {
    if (!selected || !canApply) return;
    if (selected.confirm) {
      setConfirmOpen(true);
      return;
    }
    run.mutate(selected.id);
  }

  const confirmAction = selected?.id === "dismiss" || selected?.id === "ban-account" ? null : selected?.id ?? null;

  return (
    <div className="grid min-w-0 content-start gap-4">
      <section className="grid gap-3 bg-card/60 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <SectionLabel>What was reported</SectionLabel>
            <h2 className="mt-1 break-words font-primary text-2xl uppercase leading-none [overflow-wrap:anywhere]">{targetTitle(report)}</h2>
          </div>
          <Badge variant={report.status === "open" ? "secondary" : "outline"}>{report.status}</Badge>
        </div>
        <ReportedPreview report={report} snapshot={snapshot} />
      </section>

      <section className="grid gap-2 bg-card/60 p-4 text-sm">
        <SectionLabel>Report</SectionLabel>
        <DetailRow label="Reason" value={report.reason} />
        <DetailRow label="Reporter said" value={report.details?.trim() || "No extra details"} />
        <DetailRow label="Reported by" value={`${actorLabel(report.reporterDisplayName, report.reporterAuthAccountId)} · ${formatDate(report.createdAt)}`} />
        <DetailRow label="Owner" value={actorLabel(report.targetOwnerDisplayName, report.targetOwnerAuthAccountId)} />
      </section>

      {report.status !== "open" ? (
        <section className="grid gap-2 bg-card/60 p-4 text-sm">
          <SectionLabel>Decision</SectionLabel>
          <DetailRow label={report.status === "dismissed" ? "Dismissed" : "Resolved"} value={report.resolvedAt ? formatDate(report.resolvedAt) : "Unknown time"} />
          <DetailRow label="Note" value={report.resolutionNote?.trim() || "No note"} />
        </section>
      ) : canResolveReports(permissionSource) ? (
        <section className="grid gap-4 bg-card/60 p-4">
          <fieldset className="grid gap-2">
            <legend className="mb-2"><SectionLabel>Your decision</SectionLabel></legend>
            {options.map((option) => (
              <label key={option.id} className={`flex cursor-pointer items-start gap-3 border p-3 transition-colors ${decision === option.id ? (option.destructive ? "border-destructive/70 bg-destructive/10" : "border-primary/60 bg-primary/10") : "border-foreground/10 hover:border-foreground/25"}`}>
                <input type="radio" name="moderation-decision" className="mt-1 accent-[hsl(var(--primary))]" checked={decision === option.id} onChange={() => setDecision(option.id)} />
                <span className="grid min-w-0 gap-0.5">
                  <span className="font-primary text-sm uppercase">{option.title}</span>
                  <span className="text-sm text-foreground/85">{option.outcome}</span>
                  <span className="text-xs text-muted-foreground">{option.undo}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {selected?.id === "suspend-account" ? (
            <div className="grid gap-2">
              <Label htmlFor="report-suspension-end">Suspended until</Label>
              <Input id="report-suspension-end" type="datetime-local" value={suspensionEnd} onChange={(event) => setSuspensionEnd(event.target.value)} />
            </div>
          ) : null}
          {restricting ? (
            <div className="grid gap-2">
              <Label htmlFor="report-restriction-reason">Reason shown to the user</Label>
              <Textarea id="report-restriction-reason" rows={3} value={restrictionReason} onChange={(event) => setRestrictionReason(event.target.value)} placeholder="Shown when they try to sign in." />
            </div>
          ) : null}

          <div className="grid gap-2">
            <Label htmlFor="report-note">{needsNote ? "Audit note (required)" : "Audit note (optional)"}</Label>
            <Textarea id="report-note" value={note} maxLength={1000} rows={3} placeholder="Why you made this call. Other moderators see it in the audit log." onChange={(event) => onNote(event.target.value)} />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {missingNote || missingReason ? <span className="text-xs text-muted-foreground">{missingReason ? "Add a reason for the user to continue." : "Add an audit note to continue."}</span> : null}
            <Button type="button" variant={selected?.destructive ? "destructive" : "default"} disabled={!canApply || run.isPending} onClick={apply}>
              {run.isPending ? "Applying..." : applyLabel(selected?.id ?? "dismiss")}
            </Button>
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title={selected?.id === "ban-account" ? "Ban account?" : confirmTitle(confirmAction)}
        description={selected?.id === "ban-account" ? "This blocks the account from signing in until a moderator lifts the ban, and resolves the report." : confirmDescription(confirmAction)}
        confirmLabel={selected?.id === "ban-account" ? "BAN" : confirmLabel(confirmAction)}
        busy={run.isPending}
        onOpenChange={setConfirmOpen}
        onConfirm={() => { if (selected) run.mutate(selected.id); }}
      />
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="font-primary text-xs uppercase tracking-wide text-muted-foreground">{children}</p>;
}

function ReportedPreview({ report, snapshot }: { report: WorkshopReport; snapshot: Record<string, string> }) {
  if (report.targetType === "asset") {
    const publicId = snapshotValue(snapshot, "publicId");
    return (
      <PreviewBox icon={<FileWarning className="h-5 w-5" aria-hidden="true" />} href={publicId ? `/library/${encodeURIComponent(publicId)}` : undefined} linkLabel="Open asset">
        <span className="font-semibold [overflow-wrap:anywhere]">{snapshotValue(snapshot, "title") || "Untitled asset"}</span>
        <span className="text-muted-foreground">{assetTypeLabel(snapshotValue(snapshot, "assetType") || "asset")} by {snapshotValue(snapshot, "authorDisplayNameSnapshot") || actorLabel(report.targetOwnerDisplayName, report.targetOwnerAuthAccountId)}</span>
      </PreviewBox>
    );
  }
  if (report.targetType === "comment") {
    const assetPublicId = snapshotValue(snapshot, "assetPublicId");
    return (
      <PreviewBox icon={<MessageCircle className="h-5 w-5" aria-hidden="true" />} href={assetPublicId ? `/library/${encodeURIComponent(assetPublicId)}` : undefined} linkLabel="Open asset">
        <blockquote className="whitespace-pre-wrap break-words border-l-2 border-primary/50 pl-3 text-foreground [overflow-wrap:anywhere]">{snapshotValue(snapshot, "body") || "Comment text was not captured."}</blockquote>
        <span className="text-muted-foreground">{snapshotValue(snapshot, "authorDisplayNameSnapshot") || "Unknown author"} on {snapshotValue(snapshot, "assetTitle") || "an asset"}</span>
      </PreviewBox>
    );
  }
  const creatorName = snapshotValue(snapshot, "creatorName");
  return (
    <PreviewBox icon={<UserRound className="h-5 w-5" aria-hidden="true" />} href={creatorName ? `/${encodeURIComponent(creatorName)}` : undefined} linkLabel="Open profile">
      <span className="font-semibold [overflow-wrap:anywhere]">{snapshotValue(snapshot, "displayName") || actorLabel(report.targetOwnerDisplayName, report.targetOwnerAuthAccountId)}</span>
      <span className="text-muted-foreground">{creatorName ? `/${creatorName}` : "No creator name set"}</span>
    </PreviewBox>
  );
}

function PreviewBox({ icon, href, linkLabel, children }: { icon: ReactNode; href?: string; linkLabel: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-3 bg-background/60 p-3 text-sm shadow-[inset_0_1px_2px_rgb(0_0_0_/_0.45)]">
      <span className="mt-0.5 text-primary">{icon}</span>
      <div className="grid min-w-0 flex-1 basis-48 gap-1">{children}</div>
      {href ? (
        <Link className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold uppercase text-primary hover:underline" href={href} target="_blank">
          {linkLabel}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

function decisionOptions(targetType: string, permissionSource: PermissionSource): DecisionOption[] {
  const dismiss: DecisionOption = { id: "dismiss", title: "Dismiss", outcome: "No action. The report closes and nothing changes for the owner.", undo: "Dismissed reports stay readable under Dismissed." };
  if (targetType === "asset" && canModerateAssets(permissionSource)) {
    return [
      dismiss,
      { id: "hide-asset", title: "Hide asset", outcome: "Removed from listings and its public page. The owner keeps it.", undo: "Can be restored from Hidden assets." },
      { id: "delete-asset", title: "Delete asset", outcome: "Deleted for everyone, including the owner.", undo: "Cannot be undone from the moderation console.", destructive: true, confirm: true },
    ];
  }
  if (targetType === "comment" && canModerateComments(permissionSource)) {
    return [dismiss, { id: "hide-comment", title: "Hide comment", outcome: "The comment disappears from the asset page.", undo: "Can be restored from Hidden comments." }];
  }
  if (targetType === "account" && canRestrictUsers(permissionSource)) {
    return [
      dismiss,
      { id: "suspend-account", title: "Suspend account", outcome: "Blocks sign-in until the date you pick.", undo: "Ends on its own, or lift it early from Users." },
      { id: "ban-account", title: "Ban account", outcome: "Blocks sign-in with no end date.", undo: "Can be lifted from Users.", destructive: true, confirm: true },
    ];
  }
  return [dismiss];
}

function applyLabel(decision: Decision) {
  if (decision === "hide-asset") return "Hide asset";
  if (decision === "delete-asset") return "Delete asset";
  if (decision === "hide-comment") return "Hide comment";
  if (decision === "suspend-account") return "Suspend account";
  if (decision === "ban-account") return "Ban account";
  return "Dismiss report";
}
