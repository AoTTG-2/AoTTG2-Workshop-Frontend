"use client";

import { Button, Card, CardContent, CardHeader, CardTitle, CommentBox, Sidebar, SidebarHeader, SidebarItem, SidebarSection, Spinner, StatCard, renderCommentMarkdown } from "@aottg2/ui";
import { Bell, BellRing, Eye, FolderOpen, MessageCircle, ThumbsUp, Download, Star } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { getAccessToken } from "../auth/storage";
import { CreatorIdentityLink } from "../components/CreatorIdentityLink";
import { Pagination } from "../components/Pagination";
import { WorkshopAssetCard } from "../components/WorkshopAssetCard";
import { queryClient } from "../lib/queryClient";
import {
  assetPath,
  getCreatorDashboard,
  listAssets,
  listDashboardComments,
  listFavoriteAssets,
  listNotifications,
  listSubscriptions,
  setAssetSubscription,
  markAllNotificationsRead,
  markNotificationRead,
  replyToAssetComment,
  type DashboardComment,
  type WorkshopAsset,
  type WorkshopNotification,
  type WorkshopSubscription,
} from "../lib/api/workshop";
import { toast } from "../lib/toast";
import { notificationLabel, notificationTitle, parseNotificationMetadata, versionText } from "../lib/workshop/notifications";
import { assetTypeLabel } from "../lib/workshop/taxonomy";

type DashboardTab = "overview" | "assets" | "favorites" | "updates" | "comments" | "notifications";
const dashboardPageSize = 24;

const tabs: { id: DashboardTab; label: string; icon: ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <Eye className="h-4 w-4" /> },
  { id: "assets", label: "Assets", icon: <FolderOpen className="h-4 w-4" /> },
  { id: "favorites", label: "Favorites", icon: <Star className="h-4 w-4" /> },
  { id: "updates", label: "Updates", icon: <BellRing className="h-4 w-4" /> },
  { id: "comments", label: "Comments", icon: <MessageCircle className="h-4 w-4" /> },
  { id: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
];

export function DashboardShell() {
  const [tab, setTab] = useState<DashboardTab>("overview");
  const token = getAccessToken();

  const dashboardQuery = useQuery({
    queryKey: ["workshop", "dashboard"],
    queryFn: () => getCreatorDashboard(token!),
    enabled: Boolean(token),
  });

  const unread = dashboardQuery.data?.unreadNotificationCount ?? 0;

  return (
    <main className="relative min-h-[calc(100vh-3.5rem)] bg-background lg:min-h-[calc(100vh-4rem)]">
      <div className="flex min-h-[calc(100vh-3.5rem)] flex-col lg:block lg:min-h-[calc(100vh-4rem)]">
        <Sidebar className="shrink-0 bg-card shadow-none lg:fixed lg:left-0 lg:top-16 lg:h-[calc(100vh-4rem)] lg:w-64 lg:pl-3">
          <SidebarHeader className="gap-2">
            <div className="font-primary text-lg font-semibold uppercase">Creator Dashboard</div>
          </SidebarHeader>
          <SidebarSection>
            {tabs.map((item) => (
              <SidebarItem key={item.id} active={tab === item.id} icon={item.icon} onClick={() => setTab(item.id)}>
                <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  <span>{item.label}</span>
                  {item.id === "notifications" && unread > 0 ? <NotificationDot /> : null}
                </span>
              </SidebarItem>
            ))}
          </SidebarSection>
        </Sidebar>

        <section className="min-w-0 space-y-5 px-4 py-6 lg:ml-64 lg:px-8">
          {dashboardQuery.isLoading ? (
            <div className="grid min-h-96 place-items-center border border-border bg-card/40">
              <Spinner variant="primary" label="Loading dashboard" />
            </div>
          ) : dashboardQuery.isError ? (
            <EmptyPanel title="Dashboard unavailable" text="Could not load creator dashboard." />
          ) : dashboardQuery.data ? (
            <>
              {tab === "overview" ? <OverviewPanel data={dashboardQuery.data} onTab={setTab} /> : null}
              {tab === "assets" ? <AssetsPanel /> : null}
              {tab === "favorites" ? <FavoritesPanel /> : null}
              {tab === "updates" ? <UpdatesPanel /> : null}
              {tab === "comments" ? <CommentsPanel /> : null}
              {tab === "notifications" ? <NotificationsPanel /> : null}
            </>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function OverviewPanel({ data, onTab }: { data: Awaited<ReturnType<typeof getCreatorDashboard>>; onTab: (tab: DashboardTab) => void }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Assets" value={formatCount(data.stats.assetCount)} hint={`${data.stats.skinPartCount} parts / ${data.stats.skinSetCount} sets`} icon={<FolderOpen className="h-5 w-5" />} />
        <StatCard label="Downloads" value={formatCount(data.stats.downloadCount)} icon={<Download className="h-5 w-5" />} />
        <StatCard label="Thanks" value={formatCount(data.stats.likeCount)} icon={<ThumbsUp className="h-5 w-5" />} />
        <StatCard label="Comments" value={formatCount(data.stats.commentCount)} icon={<MessageCircle className="h-5 w-5" />} />
      </div>

      <DashboardSection title="Recent Assets" action={<Button variant="secondary" size="sm" onClick={() => onTab("assets")}>Manage</Button>}>
        <AssetGrid assets={data.recentAssets} empty="No assets yet." />
      </DashboardSection>
    </div>
  );
}

function AssetsPanel() {
  const router = useRouter();
  const token = getAccessToken();
  const [page, setPage] = useState(1);
  const assetsQuery = useQuery({
    queryKey: ["workshop", "dashboard-assets", page],
    queryFn: () => listAssets({ mine: true, page, pageSize: dashboardPageSize }, token),
    enabled: Boolean(token),
  });

  if (assetsQuery.isLoading) return <LoadingPanel />;
  if (assetsQuery.isError) return <EmptyPanel title="Assets unavailable" text="Could not load your assets." />;
  return (
    <>
      <AssetGrid assets={assetsQuery.data?.assets ?? []} empty="No assets yet." onOpen={(asset) => router.push(assetPath(asset))} />
      <Pagination className="mt-4" page={page} total={assetsQuery.data?.total ?? 0} pageSize={dashboardPageSize} onPage={setPage} />
    </>
  );
}

function FavoritesPanel() {
  const router = useRouter();
  const token = getAccessToken();
  const [page, setPage] = useState(1);
  const favoritesQuery = useQuery({
    queryKey: ["workshop", "dashboard-favorites", page],
    queryFn: () => listFavoriteAssets(token!, page, dashboardPageSize),
    enabled: Boolean(token),
  });

  if (favoritesQuery.isLoading) return <LoadingPanel />;
  if (favoritesQuery.isError) return <EmptyPanel title="Favorites unavailable" text="Could not load your favorites." />;
  return (
    <>
      <AssetGrid assets={favoritesQuery.data?.assets ?? []} empty="No favorites yet." onOpen={(asset) => router.push(assetPath(asset))} />
      <Pagination className="mt-4" page={page} total={favoritesQuery.data?.total ?? 0} pageSize={dashboardPageSize} onPage={setPage} />
    </>
  );
}

/** R23: assets the user follows (from `/me/subscriptions`), with new versions first. */
function UpdatesPanel() {
  const token = getAccessToken();
  const [page, setPage] = useState(1);
  const subscriptionsQuery = useQuery({
    queryKey: ["workshop", "subscriptions", page],
    queryFn: () => listSubscriptions(token!, page, dashboardPageSize),
    enabled: Boolean(token),
  });

  if (subscriptionsQuery.isLoading) return <LoadingPanel />;
  if (subscriptionsQuery.isError) return <EmptyPanel title="Updates unavailable" text="Could not load the assets you follow." />;
  const subscriptions = [...(subscriptionsQuery.data?.subscriptions ?? [])].sort((left, right) => Number(right.hasUpdate) - Number(left.hasUpdate));
  return (
    <DashboardSection title="Updates">
      <p className="text-sm text-muted-foreground">Assets you downloaded or follow. You get a notification when one publishes a new version.</p>
      {subscriptions.length === 0 ? (
        <div className="border border-border bg-card/40 p-4 text-sm text-muted-foreground">You are not following any assets yet. Downloading an asset follows it automatically.</div>
      ) : (
        <div className="grid gap-3">
          {subscriptions.map((subscription) => <SubscriptionRow key={subscription.asset.id} subscription={subscription} />)}
        </div>
      )}
      <Pagination className="mt-4" page={page} total={subscriptionsQuery.data?.total ?? 0} pageSize={dashboardPageSize} onPage={setPage} />
    </DashboardSection>
  );
}

function SubscriptionRow({ subscription }: { subscription: WorkshopSubscription }) {
  const router = useRouter();
  const token = getAccessToken();
  const { asset } = subscription;
  const unfollow = useMutation({
    mutationFn: () => setAssetSubscription(token!, asset.publicId || asset.id, false),
    onSuccess: async () => {
      toast.success("Stopped following " + asset.title, { description: "You won't get update notifications for it." });
      await queryClient.invalidateQueries({ queryKey: ["workshop", "subscriptions"] });
    },
    onError: (error) => toast.error("Could not unfollow", { description: error instanceof Error ? error.message : "Try again." }),
  });
  const seen = typeof subscription.lastSeenVersion === "number" ? `You have v${subscription.lastSeenVersion}` : "Not downloaded yet";

  return (
    <div className="grid gap-2 border border-border bg-card/50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {subscription.hasUpdate ? <span className="border border-primary/60 bg-primary/15 px-2 py-0.5 font-primary text-xs font-semibold uppercase text-primary">Update available</span> : null}
          <span className="text-xs font-semibold uppercase text-muted-foreground">{assetTypeLabel(asset.type)}</span>
        </div>
        <div className="mt-1 truncate font-primary text-base font-semibold uppercase">{asset.title}</div>
        <div className="text-sm text-muted-foreground">Latest {versionText(subscription.latestVersion, asset.latestVersionLabel)} · {seen}</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={subscription.hasUpdate ? "default" : "secondary"} onClick={() => router.push(assetPath(asset))}>{subscription.hasUpdate ? "Get Update" : "Open"}</Button>
        <Button size="sm" variant="ghost" disabled={unfollow.isPending} onClick={() => unfollow.mutate()}>Unfollow</Button>
      </div>
    </div>
  );
}

function CommentsPanel() {
  const token = getAccessToken();
  const [page, setPage] = useState(1);
  const commentsQuery = useQuery({
    queryKey: ["workshop", "dashboard-comments", page],
    queryFn: () => listDashboardComments(token!, page, dashboardPageSize),
    enabled: Boolean(token),
  });

  if (commentsQuery.isLoading) return <LoadingPanel />;
  if (commentsQuery.isError) return <EmptyPanel title="Comments unavailable" text="Could not load comments." />;
  return (
    <>
      <CommentRows comments={commentsQuery.data?.comments ?? []} />
      <Pagination className="mt-4" page={page} total={commentsQuery.data?.total ?? 0} pageSize={dashboardPageSize} onPage={setPage} />
    </>
  );
}

function NotificationsPanel() {
  const token = getAccessToken();
  const [page, setPage] = useState(1);
  const notificationsQuery = useQuery({
    queryKey: ["workshop", "notifications", page],
    queryFn: () => listNotifications(token!, page, dashboardPageSize),
    enabled: Boolean(token),
  });
  const markAll = useMutation({
    mutationFn: () => markAllNotificationsRead(token!),
    onSuccess: async () => {
      await invalidateDashboard();
    },
  });

  if (notificationsQuery.isLoading) return <LoadingPanel />;
  if (notificationsQuery.isError) return <EmptyPanel title="Notifications unavailable" text="Could not load notifications." />;
  return (
    <DashboardSection title="Notifications" action={<Button variant="secondary" size="sm" disabled={!notificationsQuery.data?.unread || markAll.isPending} onClick={() => markAll.mutate()}>Mark All Read</Button>}>
      <NotificationRows notifications={notificationsQuery.data?.notifications ?? []} />
      <Pagination className="mt-4" page={page} total={notificationsQuery.data?.total ?? 0} pageSize={dashboardPageSize} onPage={setPage} />
    </DashboardSection>
  );
}

function CommentRows({ comments, compact = false }: { comments: DashboardComment[]; compact?: boolean }) {
  if (!comments.length) return <div className="border border-border bg-card/40 p-4 text-sm text-muted-foreground">No comments yet.</div>;
  return (
    <div className="grid gap-3">
      {comments.map((comment) => (
        <CommentRow key={comment.id} comment={comment} compact={compact} />
      ))}
    </div>
  );
}

function CommentRow({ comment, compact }: { comment: DashboardComment; compact?: boolean }) {
  const router = useRouter();
  const token = getAccessToken();
  const [replyOpen, setReplyOpen] = useState(false);
  const [body, setBody] = useState("");
  const canReply = !comment.parentCommentId && comment.status === "visible";
  const reply = useMutation({
    mutationFn: () => replyToAssetComment(comment.assetPublicId, comment.id, body, token!),
    onSuccess: async () => {
      setBody("");
      setReplyOpen(false);
      await invalidateDashboard();
    },
    onError: (error) => toast.error("Could not reply", { description: error instanceof Error ? error.message : "Try again." }),
  });

  return (
    <Card>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{comment.assetTitle}</CardTitle>
          <span className="text-xs text-muted-foreground">{formatDate(comment.createdAt)}</span>
        </div>
        <CreatorIdentityLink
          className="text-sm"
          avatarClassName="h-7 w-7"
          displayName={comment.authorDisplayName}
          creatorName={comment.authorCreatorName}
          avatarKey={comment.authorAvatarKey}
        />
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className={`prose prose-sm max-w-none text-foreground ${compact ? "line-clamp-3" : ""}`}>{renderCommentMarkdown(comment.body)}</div>
        <div className="flex flex-wrap gap-2">
          {canReply ? <Button size="sm" variant="secondary" onClick={() => setReplyOpen((open) => !open)}>Reply</Button> : null}
          <Button size="sm" variant="ghost" onClick={() => router.push(`/${encodeURIComponent(comment.creatorName)}/${encodeURIComponent(comment.assetSlug)}`)}>Open Asset</Button>
        </div>
        {replyOpen ? (
          <CommentBox value={body} onChange={setBody} onSubmit={() => (body.trim() ? reply.mutate() : undefined)} onCancel={() => setReplyOpen(false)} submitLabel={reply.isPending ? "Replying..." : "Reply"} disabled={reply.isPending} placeholder="Write a reply..." />
        ) : null}
      </CardContent>
    </Card>
  );
}

function NotificationRows({ notifications, compact = false }: { notifications: WorkshopNotification[]; compact?: boolean }) {
  if (!notifications.length) return <div className="border border-border bg-card/40 p-4 text-sm text-muted-foreground">No notifications yet.</div>;
  return (
    <div className="grid gap-3">
      {notifications.map((notification) => (
        <NotificationRow key={notification.id} notification={notification} compact={compact} />
      ))}
    </div>
  );
}

function NotificationRow({ notification, compact }: { notification: WorkshopNotification; compact?: boolean }) {
  const router = useRouter();
  const token = getAccessToken();
  const read = useMutation({
    mutationFn: () => markNotificationRead(token!, notification.id),
    onSuccess: invalidateDashboard,
  });
  const meta = parseNotificationMetadata(notification.metadataJson);
  const title = notificationTitle(notification);

  return (
    <div className={`grid gap-2 border border-border bg-card/50 p-4 ${notification.readAt ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-primary text-sm font-semibold uppercase">
          {!notification.readAt ? <NotificationDot /> : null}
          {notificationLabel(notification.type)}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{formatDate(notification.createdAt)}</span>
        </div>
      </div>
      <div className={`text-sm text-muted-foreground ${compact ? "line-clamp-2" : ""}`}>{title}</div>
      {meta.commentPreview ? <div className="text-sm text-foreground">{meta.commentPreview}</div> : null}
      <div className="flex flex-wrap gap-2">
        {notification.creatorName && notification.assetSlug ? <Button size="sm" variant="secondary" onClick={() => router.push(`/${notification.creatorName}/${notification.assetSlug}`)}>{notification.type === "asset_updated" ? "Get Update" : "Open Asset"}</Button> : null}
        {!notification.readAt ? <Button size="sm" variant="ghost" disabled={read.isPending} onClick={() => read.mutate()}>Mark Read</Button> : null}
      </div>
    </div>
  );
}

function AssetGrid({ assets, empty, onOpen }: { assets: WorkshopAsset[]; empty: string; onOpen?: (asset: WorkshopAsset) => void }) {
  const router = useRouter();
  if (!assets.length) return <div className="border border-border bg-card/40 p-4 text-sm text-muted-foreground">{empty}</div>;
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {assets.map((asset) => (
        <WorkshopAssetCard key={asset.id} asset={asset} onOpen={() => (onOpen ? onOpen(asset) : router.push(assetPath(asset)))} />
      ))}
    </div>
  );
}

function DashboardSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-primary text-xl font-semibold uppercase">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function LoadingPanel() {
  return (
    <div className="grid min-h-64 place-items-center border border-border bg-card/40">
      <Spinner variant="primary" label="Loading" />
    </div>
  );
}

function EmptyPanel({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid gap-1 border border-border bg-card/40 p-6">
      <h2 className="font-primary text-lg font-semibold uppercase">{title}</h2>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function NotificationDot() {
  return <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />;
}

async function invalidateDashboard() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["workshop", "dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["workshop", "dashboard-comments"] }),
    queryClient.invalidateQueries({ queryKey: ["workshop", "notifications"] }),
  ]);
}

function formatCount(value: number) {
  return new Intl.NumberFormat(undefined, { notation: "compact" }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}
