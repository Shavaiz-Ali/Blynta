"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Captions,
  FileText,
  History,
  Scissors,
  Sparkles,
  Video,
} from "lucide-react";
import { AppButton, AppSidebar, AppSidebarItem } from "@blynta/ui";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

import { useCurrentUser } from "@/features/auth/queries";
import { InviteMembersDialog } from "@/features/dashboard/components/InviteMembersDialog";
import { AppHeader } from "./AppHeader";
import { getAppRoute } from "./routes";
import type { UserProfile } from "@/features/auth/types";
import {
  isNavItemActive,
  type NavRoute,
} from "@/features/dashboard/navigation";
import {
  UserPlusIcon,
  FilmIcon,
  ClockIcon,
  CreditCardIcon,
  UploadIcon,
  Share2Icon,
  UserIcon,
  ActivityIcon,
} from "@/features/dashboard/icons";

/* -------------------------------------------------------------------------- */
/*                                 Icon set                                   */
/* -------------------------------------------------------------------------- */

const Icon = {
  LayoutDashboard: (p: React.SVGProps<SVGSVGElement>) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...p}
    >
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  ),
  Menu: (p: React.SVGProps<SVGSVGElement>) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...p}
    >
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  ),
  PanelLeft: (p: React.SVGProps<SVGSVGElement>) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...p}
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M9 3v18" />
    </svg>
  ),
};

/* -------------------------------------------------------------------------- */
/*                           Navigation Schema                                */
/* -------------------------------------------------------------------------- */

export interface NavGroup {
  title: string;
  items: (NavRoute & {
    label: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    badge?: string;
  })[];
}

export const navGroups: NavGroup[] = [
  {
    title: "Workspace",
    items: [{ label: "Home", href: "/dashboard", icon: Icon.LayoutDashboard }],
  },
  {
    title: "Tools",
    items: [
      { label: "Short Clips", href: "/short-clips", icon: Scissors },
      { label: "Long Clips", href: "/long-clips", icon: Video },
      { label: "Add Captions", href: "/captions", icon: Captions },
      { label: "Transcription", href: "/transcription", icon: FileText },
    ],
  },
  {
    title: "Library",
    items: [
      { label: "My Clips", href: "/my-clips", icon: FilmIcon },
      { label: "AI Studio", href: "/studio", icon: Sparkles },
      { label: "Jobs", href: "/job-history", icon: History },
    ],
  },
  {
    title: "Publish",
    items: [
      { label: "Publications", href: "/publications", icon: UploadIcon },
      { label: "Calendar", href: "/calendar", icon: ClockIcon },
      {
        label: "Social Accounts",
        href: "/social-accounts",
        icon: Share2Icon,
      },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Profile", href: "/profile", icon: UserIcon },
      { label: "Activity", href: "/activity", icon: ActivityIcon },
      { label: "Billing", href: "/billing", icon: CreditCardIcon },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*                           Nav Item                                         */
/* -------------------------------------------------------------------------- */

function NavItem({
  item,
  isActive,
  isCollapsed,
  onNavigate,
}: {
  item: NavGroup["items"][number];
  isActive: boolean;
  isCollapsed: boolean;
  onNavigate?: () => void;
}) {
  const Comp = item.icon;
  return (
    <AppSidebarItem
      label={item.label}
      icon={<Comp />}
      active={isActive}
      collapsed={isCollapsed}
      disabled={item.disabled}
      href={item.href}
      aria-label={isCollapsed ? item.label : undefined}
      className={cn(
        "min-h-9 text-[13px]",
        isActive &&
          "bg-selected text-primary shadow-none before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary",
      )}
      onClick={onNavigate}
      badge={
        item.badge ? (
          <Badge
            variant={isActive ? "outline" : "secondary"}
            className="text-[10px] h-4 px-1.5 font-bold uppercase tracking-wider ml-auto"
          >
            {item.badge}
          </Badge>
        ) : undefined
      }
      renderLink={(props) => <Link href={item.href} {...props} />}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                           Sidebar Content                                  */
/* -------------------------------------------------------------------------- */

function SidebarContent({
  isCollapsed,
  onOpenInvite,
  onNavigate,
  profile,
}: {
  isCollapsed: boolean;
  onOpenInvite: () => void;
  onNavigate?: () => void;
  profile?: UserProfile;
}) {
  const pathname = usePathname();

  const initials = (profile?.name || profile?.email || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto overflow-x-hidden">
      {/* ── Logo & Workspace Lockup ── */}
      <div
        className={cn(
          "flex items-center shrink-0 px-3.5 pt-3.5 pb-1",
          isCollapsed ? "justify-center" : "justify-between",
        )}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5 rounded-md"
          aria-label="Blynta home"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
            <FilmIcon className="size-4" aria-hidden="true" />
          </span>
          {!isCollapsed && (
            <span className="text-lg font-semibold tracking-tight">Blynta</span>
          )}
        </Link>
      </div>

      <div className="px-2.5 py-0.5">
        <Separator className="bg-border/50" />
      </div>

      {/* ── Grouped Navigation ── */}
      <nav
        aria-label="Workspace navigation"
        className="flex flex-1 flex-col gap-3 px-2.5 pb-3"
      >
        {navGroups.map((group) => (
          <div key={group.title} className="flex flex-col gap-0.5">
            {!isCollapsed && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = isNavItemActive(pathname, item);
              return (
                <NavItem
                  key={item.label}
                  item={item}
                  isActive={isActive}
                  isCollapsed={isCollapsed}
                  onNavigate={onNavigate}
                />
              );
            })}
          </div>
        ))}
      </nav>

      {/* ── Sidebar Footer: Workspace & User Profile ── */}
      <div
        className={cn(
          "shrink-0 mt-auto border-t border-border/60",
          isCollapsed ? "p-2" : "p-3 space-y-2.5",
        )}
      >
        {!isCollapsed ? (
          <>
            <div className="flex items-center gap-2.5 px-0.5">
              <Avatar className="h-8 w-8 rounded-lg shrink-0 border border-border/80 bg-muted">
                <AvatarFallback className="rounded-lg bg-primary/15 text-primary text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground truncate leading-tight">
                  {profile?.name || "Workspace"}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {profile?.email || "Personal workspace"}
                </p>
              </div>
            </div>

            <AppButton
              variant="outline"
              size="sm"
              onClick={onOpenInvite}
              className="w-full justify-center h-8 text-xs font-medium cursor-pointer shadow-2xs border-border/70 hover:bg-muted/60"
              icon={<UserPlusIcon className="h-3.5 w-3.5 text-primary" />}
            >
              Invite members
            </AppButton>
          </>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={onOpenInvite}
                  className="flex justify-center w-full py-1 hover:opacity-80 transition-opacity cursor-pointer"
                />
              }
            >
              <Avatar className="h-8 w-8 rounded-lg border border-border/80 bg-muted">
                <AvatarFallback className="rounded-lg bg-primary/15 text-primary text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {profile?.name || "Workspace"}
              <br />
              <span className="text-muted-foreground">+ Invite members</span>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Authenticated application shell                    */
/* -------------------------------------------------------------------------- */

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { workspace } = getAppRoute(pathname);
  const { data: profile, isError } = useCurrentUser();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [inviteOpen, setInviteOpen] = React.useState(false);

  return (
    <div
      className={cn(
        "production-shell flex h-dvh min-h-0 bg-background text-foreground overflow-hidden",
      )}
    >
      <a
        href="#workspace-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      {/* ── Desktop Collapsible Sidebar ── */}
      <AppSidebar
        id="app-sidebar"
        collapsed={isCollapsed}
        className={cn("h-full", !isCollapsed && "w-[208px] lg:w-[224px]")}
      >
        <SidebarContent
          profile={profile}
          isCollapsed={isCollapsed}
          onOpenInvite={() => setInviteOpen(true)}
        />
      </AppSidebar>

      {/* ── Mobile Drawer (shadcn Sheet) ── */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          id="app-mobile-navigation"
          side="left"
          finalFocus={() =>
            document.querySelector<HTMLButtonElement>(
              'button[aria-label="Open menu"]',
            )
          }
          className="w-[min(280px,85vw)] p-0 bg-sidebar text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent
            profile={profile}
            isCollapsed={false}
            onOpenInvite={() => {
              setMobileOpen(false);
              setInviteOpen(true);
            }}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* ── Main Content Viewport ── */}
      <div
        className={cn("flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden")}
      >
        {/* Topbar */}
        <AppHeader
          collapsed={isCollapsed}
          mobileNavigationOpen={mobileOpen}
          onCollapse={() => setIsCollapsed((prev) => !prev)}
          onMenu={() => setMobileOpen(true)}
          profile={profile}
          profileError={isError}
        />

        <main
          id="workspace-content"
          tabIndex={-1}
          className={
            workspace
              ? "flex-1 min-h-0 min-w-0 w-full overflow-y-auto lg:overflow-hidden"
              : "flex-1 min-h-0 min-w-0 w-full overflow-y-auto"
          }
        >
          {children}
        </main>
      </div>

      {/* Invite Members Modal */}
      <InviteMembersDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </div>
  );
}

export { Icon };
