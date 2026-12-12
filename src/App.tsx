"use client";

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Input, Label } from "@aottg2/ui";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Gauge, LogIn, LogOut, ShieldAlert, UploadCloud, UserCircle } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { websiteLogoutUrl } from "./auth/loginRedirect";
import { getAccessToken } from "./auth/storage";
import { useAuth } from "./auth/useAuth";
import { canAccessWorkshopModeration, canResolveReports } from "./auth/workshopPermissions";
import { listModerationReports, listNotifications, setCreatorName } from "./lib/api/workshop";
import { LEGAL_FOOTER_LINKS } from "./lib/legal";
import { toast } from "./lib/toast";
import { NAV_SECTIONS } from "./lib/workshop/taxonomy";
import { WorkshopStatusBanner } from "./components/WorkshopStatusBanner";

export function RequireAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const query = window.location.search.replace(/^\?/, "");
      const next = `${pathname}${query ? `?${query}` : ""}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="route-shell grid min-h-screen place-items-center bg-background p-6">
        <Card>
          <CardHeader>
            <CardTitle>Loading...</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription>Checking your session.</CardDescription>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      <ScrollToTop />
      <div className="route-shell min-h-screen bg-background pt-14 lg:pt-16">
        <WorkshopStatusBanner />
        {children}
      </div>
      <WorkshopFooter />
    </div>
  );
}

function WorkshopFooter() {
  return (
    <footer className="aottg2-texture border-t border-border/80 px-6 py-6 text-sm text-muted-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="grid gap-3">
          <nav className="flex flex-wrap gap-x-5 gap-y-2 font-primary text-xs uppercase tracking-wide text-foreground" aria-label="Workshop legal links">
            {LEGAL_FOOTER_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="transition-colors duration-150 hover:text-primary">
                {link.label}
              </Link>
            ))}
          </nav>
          <p>Unofficial fan project. User-submitted listings and uploads.</p>
        </div>
        <p className="font-primary text-xs uppercase tracking-wide text-foreground">
          AoTTG Workshop developed by{" "}
          <a href="https://gisketch.com" target="_blank" rel="noreferrer" className="text-primary transition-colors duration-150 hover:text-foreground">
            gisketch
          </a>
        </p>
      </div>
    </footer>
  );
}

function TopBar() {
  const { isAuthenticated, isLoading, profile, workshopUser, logout, refreshProfile } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creatorDialogOpen, setCreatorDialogOpen] = useState(false);
  const [creatorNameInput, setCreatorNameInput] = useState("");
  const [creatorNameAccepted, setCreatorNameAccepted] = useState(false);
  const [creatorNameBusy, setCreatorNameBusy] = useState(false);
  const accountLabel = isLoading ? "ACCOUNT" : isAuthenticated ? profile?.displayName ?? "ACCOUNT" : "LOGIN";
  const discoverActive = pathname === "/discover" || pathname === "/";
  const activeSection = NAV_SECTIONS.find((section) => pathname === section.href) ?? null;
  const creatorsActive = pathname === "/creators";
  const moderationActive = pathname === "/moderation";
  const accountActive = pathname === "/dashboard" || pathname === "/login";
  const permissionSource = workshopUser ?? profile;
  const canAccessModeration = canAccessWorkshopModeration(permissionSource);
  const canReadReports = canResolveReports(permissionSource);
  const accessToken = isAuthenticated ? getAccessToken() : null;
  const unreadQuery = useQuery({
    queryKey: ["workshop", "notifications", "nav", profile?.accountId],
    queryFn: () => listNotifications(accessToken!, 1, 1, true),
    enabled: Boolean(accessToken),
    refetchInterval: 60_000,
  });
  const openReportsQuery = useQuery({
    queryKey: ["workshop", "moderation", "reports", "nav-dot"],
    queryFn: () => listModerationReports(accessToken!, "open", undefined, 1, 1),
    enabled: Boolean(accessToken && canReadReports),
    refetchInterval: 60_000,
  });
  const hasUnreadNotifications = (unreadQuery.data?.unread ?? 0) > 0;
  const hasOpenReports = (openReportsQuery.data?.total ?? 0) > 0;
  const normalizedCreatorName = normalizeSlug(creatorNameInput);
  const canSetCreatorName = Boolean(normalizedCreatorName) && normalizedCreatorName.length <= 32 && creatorNameAccepted && !creatorNameBusy;

  function closeFocusedMenu() {
    const activeElement = document.activeElement as { blur?: () => void } | null;
    activeElement?.blur?.();
  }

  function go(path: string) {
    router.push(path);
    setMobileOpen(false);
  }

  function goDashboardOrLogin() {
    closeFocusedMenu();
    if (isLoading) return;
    go(isAuthenticated ? "/dashboard" : "/login");
  }

  function goProfileOrLogin() {
    closeFocusedMenu();
    if (isLoading) return;
    if (!isAuthenticated) {
      go("/login");
      return;
    }
    if (workshopUser?.creatorName) {
      go(`/${encodeURIComponent(workshopUser.creatorName)}`);
      return;
    }
    if (!workshopUser) {
      toast.error("Could not load Workshop profile", { description: "Try again in a moment." });
      return;
    }
    setMobileOpen(false);
    setCreatorDialogOpen(true);
  }

  async function confirmCreatorName() {
    const token = getAccessToken();
    if (!token) {
      toast.error("Could not set creator name", { description: "Sign in again before opening your profile." });
      return;
    }
    if (!canSetCreatorName) return;

    try {
      setCreatorNameBusy(true);
      await setCreatorName(token, normalizedCreatorName);
      await refreshProfile();
      setCreatorDialogOpen(false);
      setCreatorNameAccepted(false);
      setCreatorNameInput("");
      go(`/${encodeURIComponent(normalizedCreatorName)}`);
    } catch (error) {
      toast.error("Could not set creator name", { description: error instanceof Error ? error.message : "Try another creator name." });
    } finally {
      setCreatorNameBusy(false);
    }
  }

  async function handleLogout() {
    closeFocusedMenu();
    setMobileOpen(false);
    await logout();
    window.location.href = websiteLogoutUrl("/");
  }

  return (
    <header className="fixed top-0 z-[1000] w-full overflow-visible">
      <div className="aottg2-texture relative z-[1000] flex h-14 w-full items-center justify-between px-4 shadow-lg lg:h-16 lg:px-8">
        <button type="button" className="workshop-control-free flex min-h-10 min-w-10 shrink-0 items-center transition-transform duration-150 ease-out active:scale-[0.96]" aria-label="AoTTG2 Workshop home" onClick={() => go("/")}>
          <span className="aottg2-text-logo font-primary text-lg leading-none tracking-wide sm:text-xl lg:text-2xl">
            <span className="aottg2-text-logo-part text-foreground" data-text="AoTTG">AoTTG</span>
            <span className="aottg2-text-logo-part aottg2-textured-text text-primary" data-text="WORKSHOP">WORKSHOP</span>
          </span>
        </button>

        <nav className="hidden flex-row items-center gap-2 text-foreground md:flex lg:gap-4" aria-label="Primary navigation">
          <NavTab active={discoverActive} onClick={() => go("/discover")}>Discover</NavTab>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-current={activeSection ? "page" : undefined} className="workshop-control-free workshop-brush-tab inline-flex items-center gap-1">
                {activeSection ? activeSection.label : "Browse"}
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="z-[1100] min-w-52">
              {NAV_SECTIONS.map((section) => (
                <DropdownMenuItem key={section.key} className={`gap-2 ${activeSection?.key === section.key ? "text-primary" : ""}`} onSelect={() => go(section.href)}>
                  <section.icon className="h-4 w-4" aria-hidden="true" />
                  {section.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <NavTab active={creatorsActive} onClick={() => go("/creators")}>Creators</NavTab>
          {canAccessModeration ? (
            <NavTab active={moderationActive} label={hasOpenReports ? "Moderation, open reports" : "Moderation"} onClick={() => go("/moderation")}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xl:inline">Moderation</span>
              {hasOpenReports ? <NotificationDot /> : null}
            </NavTab>
          ) : null}
          <Button type="button" size="sm" className="ml-1" onClick={() => go(isAuthenticated ? "/library/publish" : "/login?next=%2Flibrary%2Fpublish")}>
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            Publish
          </Button>
          <AccountMenu
            accountActive={accountActive}
            accountLabel={accountLabel}
            hasUnreadNotifications={hasUnreadNotifications}
            isAuthenticated={isAuthenticated}
            isLoading={isLoading}
            onDashboardOrLogin={goDashboardOrLogin}
            onProfileOrLogin={goProfileOrLogin}
            onLogout={handleLogout}
          />
        </nav>

        <Button className="md:hidden" type="button" variant="ghost" onClick={() => setMobileOpen((open) => !open)} aria-expanded={mobileOpen} aria-controls="mobile-navigation">
          MENU
        </Button>
      </div>

      {mobileOpen ? (
        <nav id="mobile-navigation" className="grid bg-background font-primary text-foreground shadow-[0_18px_30px_rgb(0_0_0_/_0.24)] md:hidden" aria-label="Mobile navigation">
          <MobileNavButton active={discoverActive} onClick={() => go("/discover")}>Discover</MobileNavButton>
          {NAV_SECTIONS.map((section) => (
            <MobileNavButton key={section.key} active={activeSection?.key === section.key} onClick={() => go(section.href)}>{section.label}</MobileNavButton>
          ))}
          <MobileNavButton active={creatorsActive} onClick={() => go("/creators")}>Creators</MobileNavButton>
          <MobileNavButton onClick={() => go(isAuthenticated ? "/library/publish" : "/login?next=%2Flibrary%2Fpublish")}>Publish</MobileNavButton>
          {canAccessModeration ? <MobileNavButton active={moderationActive} showDot={hasOpenReports} onClick={() => go("/moderation")}>Moderation</MobileNavButton> : null}
          {!isLoading && isAuthenticated ? <MobileNavButton onClick={goProfileOrLogin}>Profile</MobileNavButton> : null}
          <MobileNavButton active={accountActive} disabled={isLoading} showDot={hasUnreadNotifications} onClick={goDashboardOrLogin}>{isLoading ? "Account" : isAuthenticated ? "Dashboard" : "Login"}</MobileNavButton>
          {!isLoading && isAuthenticated ? <MobileNavButton onClick={handleLogout}>Logout</MobileNavButton> : null}
        </nav>
      ) : null}
      <Dialog open={creatorDialogOpen} onOpenChange={(open) => { if (open || workshopUser?.creatorName) setCreatorDialogOpen(open); }}>
        <DialogContent variant="destructive">
          <DialogHeader>
            <DialogTitle>Set Creator Name Forever</DialogTitle>
            <DialogDescription>Choose carefully. Your creator name can only be set once because it becomes part of every asset and profile link.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="nav-creator-name">Creator Name</Label>
              <Input id="nav-creator-name" className="h-10 text-sm" value={creatorNameInput} maxLength={64} onChange={(event) => setCreatorNameInput(event.target.value)} />
            </div>
            <div className="flex items-start gap-3 text-sm text-muted-foreground">
              <Checkbox id="nav-creator-name-forever" checked={creatorNameAccepted} onCheckedChange={(checked) => setCreatorNameAccepted(checked === true)} />
              <Label htmlFor="nav-creator-name-forever" className="leading-5">I understand this creator name is permanent.</Label>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Creator names must follow{" "}
              <Link href="/legal/content-rules" className="font-medium text-primary hover:underline">Content Rules</Link>
              {" "}and{" "}
              <Link href="/legal/community" className="font-medium text-primary hover:underline">Community Guidelines</Link>.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="destructive" disabled={!canSetCreatorName} onClick={() => void confirmCreatorName()}>
              {creatorNameBusy ? "Saving..." : "Set Forever And Open Profile"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}

interface AccountMenuProps {
  accountActive: boolean;
  accountLabel: string;
  hasUnreadNotifications: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  onDashboardOrLogin: () => void;
  onProfileOrLogin: () => void;
  onLogout: () => void | Promise<void>;
}

function AccountMenu({ accountActive, accountLabel, hasUnreadNotifications, isAuthenticated, isLoading, onDashboardOrLogin, onProfileOrLogin, onLogout }: AccountMenuProps) {
  return (
    <div className="group relative z-[1101] flex h-full items-center">
      <button
        type="button"
        aria-haspopup="menu"
        className={`workshop-control-free relative inline-flex max-w-[12rem] cursor-pointer items-center gap-2 transition-colors duration-150 ease-out hover:text-primary focus:text-primary focus:outline-none ${accountActive ? "text-primary" : ""}`}
      >
        <span className="h-4 w-4 shrink-0" aria-hidden="true"><UserCircle className="h-4 w-4" /></span>
        <span className="truncate">{accountLabel}</span>
        {hasUnreadNotifications ? <NotificationDot className="absolute -right-2 -top-1" /> : null}
      </button>
      <div className="invisible fixed right-4 top-11 z-[1100] w-56 pt-1 opacity-0 transition-[opacity,visibility] duration-150 ease-out group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 lg:right-8">
        <div role="menu" className="aottg2-theme aottg2-palette-workshop aottg2-menu-content dark overflow-hidden rounded-none bg-popover p-1 text-popover-foreground shadow-md">
          <MenuLabel>Account</MenuLabel>
          {isLoading ? (
            <MenuItem disabled onClick={() => {}}>
              <MenuIcon><UserCircle className="h-4 w-4" /></MenuIcon>
              Checking Account
            </MenuItem>
          ) : isAuthenticated ? (
            <MenuItem onClick={onProfileOrLogin}>
              <MenuIcon><UserCircle className="h-4 w-4" /></MenuIcon>
              Profile
            </MenuItem>
          ) : null}
          {!isLoading ? <MenuItem onClick={onDashboardOrLogin}>
            <MenuIcon>{isAuthenticated ? <Gauge className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}</MenuIcon>
            <span className="flex flex-1 items-center justify-between gap-3">
              {isAuthenticated ? "Dashboard" : "Login"}
              {isAuthenticated && hasUnreadNotifications ? <NotificationDot /> : null}
            </span>
          </MenuItem> : null}
          {!isLoading && isAuthenticated ? (
            <MenuItem onClick={onLogout}>
              <MenuIcon><LogOut className="h-4 w-4" /></MenuIcon>
              Logout
            </MenuItem>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function NavTab({ active, children, label, onClick }: { active: boolean; children: ReactNode; label?: string; onClick: () => void }) {
  return (
    <button type="button" aria-current={active ? "page" : undefined} aria-label={label} className="workshop-control-free workshop-brush-tab" onClick={onClick}>
      {children}
    </button>
  );
}

function MenuIcon({ children }: { children: ReactNode }) {
  return <span className="mr-2 inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">{children}</span>;
}

function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="aottg2-emboss-bg aottg2-cta-primary -mx-1 -mt-1 mb-1 px-3 py-2 font-primary text-xs uppercase leading-none tracking-wider text-primary-foreground">{children}</div>;
}

function MenuItem({ children, disabled = false, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void | Promise<void> }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="workshop-control-free relative flex w-full cursor-default select-none items-center rounded-none px-2 py-1.5 font-primary text-sm outline-none transition-[background-color,color,opacity] duration-150 ease-out hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-current"
    >
      {children}
    </button>
  );
}

function MobileNavButton({ active, children, disabled = false, onClick, showDot }: { active?: boolean; children: ReactNode; disabled?: boolean; onClick: () => void | Promise<void>; showDot?: boolean }) {
  return (
    <button type="button" disabled={disabled} className={`workshop-control-free w-full p-4 text-left transition-colors duration-150 ease-out hover:bg-muted disabled:opacity-60 disabled:hover:bg-transparent ${active ? "text-primary" : ""}`} onClick={onClick}>
      <span className="relative inline-flex items-center gap-2">
        {children}
        {showDot ? <span className="h-2.5 w-2.5 rounded-full bg-destructive" aria-hidden="true" /> : null}
      </span>
    </button>
  );
}

function NotificationDot({ className = "" }: { className?: string }) {
  return <span className={`h-2.5 w-2.5 shrink-0 rounded-full bg-destructive ${className}`} aria-hidden="true" />;
}

function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function normalizeSlug(value: string | undefined) {
  return value?.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) ?? "";
}
