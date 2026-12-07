"use client";

import {
  useRef,
  useState,
  type ComponentType,
  type SVGProps,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutProduct } from "@blynta/auth/client";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  Clapperboard,
  CreditCard,
  Film,
  House,
  Layers,
  LogOut,
  Settings,
  Share2,
  Sparkles,
  Upload,
  UserPlus,
} from "lucide-react";
import {
  AppButton,
  AppCreditsControl,
  AppLogoutDialog,
  AppSidebar,
  AppSidebarGroup,
  AppSidebarItem,
} from "@blynta/ui";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCurrentUser } from "@/features/auth/queries";
import { useCreditBalance } from "@/features/billing/queries";
import { InviteMembersDialog } from "@/features/dashboard/components/InviteMembersDialog";
import {
  isNavItemActive,
  type NavRoute,
} from "@/features/dashboard/navigation";
import { studioHomeUrl } from "@/features/jobs/studio-navigation";
import { AppHeader } from "./AppHeader";
import { PageBreadcrumbs } from "./PageBreadcrumbs";
import { WorkspaceBrand } from "./WorkspaceBrand";
import { getAppRoute } from "./routes";

interface NavGroup {
  title: string;
  items: (NavRoute & {
    label: string;
    icon: ComponentType<SVGProps<SVGSVGElement>>;
  })[];
}

const studioUrl = studioHomeUrl(process.env.NEXT_PUBLIC_STUDIO_URL);

export const navGroups: NavGroup[] = [
  {
    title: "Workspace",
    items: [
      { label: "Home", href: "/dashboard", icon: House },
      { label: "My Clips", href: "/my-clips", icon: Film },
      { label: "Projects", href: "/projects", icon: Layers },
    ],
  },
  {
    title: "Edit",
    items: [
      { label: "AI Studio", href: "/studio", icon: Sparkles },
      {
        label: "Blynta Studio",
        href: studioUrl ?? "",
        disabled: !studioUrl,
        external: true,
        icon: Clapperboard,
      },
    ],
  },
  {
    title: "Publish",
    items: [
      { label: "Publications", href: "/publications", icon: Upload },
      { label: "Calendar", href: "/calendar", icon: CalendarDays },
      { label: "Social Accounts", href: "/social-accounts", icon: Share2 },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Settings", href: "/profile", icon: Settings },
      { label: "Pricing", href: "/billing", icon: CreditCard },
      { label: "Activity", href: "/activity", icon: Activity },
    ],
  },
];

function SidebarContent({
  collapsed,
  onNavigate,
  onInvite,
  onLogout,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onInvite: (trigger: HTMLElement) => void;
  onLogout: (trigger: HTMLElement) => void;
}) {
  const pathname = usePathname();

  return (
    <div className="workspace-rail-content">
      <div className="workspace-rail-top">
        <WorkspaceBrand
          className="workspace-rail-brand"
          onNavigate={onNavigate}
        />
      </div>

      <nav aria-label="Workspace navigation" className="workspace-rail-nav">
        {navGroups.map(({ title, items }) => (
          <AppSidebarGroup
            key={title}
            label={title}
            collapsed={collapsed}
            keepLabel
            className="workspace-rail-group"
          >
            {items.map((item) => (
              <AppSidebarItem
                key={item.label}
                label={item.label}
                icon={<item.icon />}
                active={isNavItemActive(pathname, item)}
                collapsed={collapsed}
                keepLabel
                disabled={item.disabled}
                href={item.href}
                aria-label={
                  item.external && !item.disabled
                    ? "Blynta Studio (opens in a new tab)"
                    : undefined
                }
                appearance="soft"
                className="workspace-nav-item"
                onClick={onNavigate}
                badge={
                  item.external && !item.disabled ? (
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  ) : undefined
                }
                renderLink={(props) =>
                  item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      {...props}
                    />
                  ) : (
                    <Link href={item.href} {...props} />
                  )
                }
              />
            ))}
            {title === "Account" && (
              <AppSidebarItem
                appearance="soft"
                label="Log out"
                icon={<LogOut />}
                aria-haspopup="dialog"
                className="workspace-nav-item"
                collapsed={collapsed}
                keepLabel
                onClick={(event) => onLogout(event.currentTarget)}
              />
            )}
          </AppSidebarGroup>
        ))}
      </nav>

      <div className="workspace-rail-footer">
        <AppSidebarItem
          appearance="soft"
          label="Invite people"
          icon={<UserPlus />}
          aria-haspopup="dialog"
          className="workspace-nav-item"
          collapsed={collapsed}
          keepLabel
          onClick={(event) => onInvite(event.currentTarget)}
        />
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { workspace, breadcrumb, projectDetails, clipDetails } =
    getAppRoute(usePathname());
  const breadcrumbs = breadcrumb && (
    <div className="workspace-breadcrumb-frame">
      <PageBreadcrumbs
        {...breadcrumb}
        vertical={projectDetails || clipDetails}
      />
    </div>
  );
  const { data: profile, isError } = useCurrentUser();
  const credits = useCreditBalance();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const inviteTrigger = useRef<HTMLElement | null>(null);
  const logoutTrigger = useRef<HTMLElement | null>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const mobileNavigation = useRef<HTMLDivElement>(null);
  function sidebarReturnFocus(trigger: HTMLElement | null) {
    return mobileNavigation.current?.contains(trigger)
      ? mobileTrigger.current
      : trigger;
  }
  function openInvite(trigger: HTMLElement | null) {
    inviteTrigger.current = sidebarReturnFocus(trigger);
    setMobileOpen(false);
    setInviteOpen(true);
  }
  function openLogout(trigger: HTMLElement) {
    logoutTrigger.current = sidebarReturnFocus(trigger);
    setMobileOpen(false);
    setLogoutOpen(true);
  }
  const plan = credits.data?.plan ?? profile?.plan;

  const creditControl = (
    <AppCreditsControl
      triggerClassName="workspace-header-credits"
      balance={credits.data?.available ?? profile?.creditsBalance}
      reserved={credits.data?.reserved ?? profile?.creditsReserved}
      resetAt={credits.data?.nextRenewal ?? undefined}
      plan={plan}
      allowance={plan ? credits.data?.planAllocations?.[plan] : undefined}
      error={
        (isError || credits.error) && !profile && !credits.data
          ? "Account credits could not be loaded."
          : undefined
      }
      billingLink={<Link href="/billing" />}
    />
  );

  return (
    <div className="production-shell">
      <a
        href="#workspace-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <div className="workspace-layout">
        <AppSidebar
          id="app-sidebar"
          collapsed={collapsed}
          data-collapsed={collapsed}
          variant="floating"
          className="workspace-rail"
        >
          <Tooltip>
            <TooltipTrigger
              render={
                <AppButton
                  variant="ghost"
                  size="icon"
                  className="workspace-rail-toggle"
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-controls="app-sidebar"
                  aria-expanded={!collapsed}
                  icon={<ChevronLeft aria-hidden="true" />}
                  onClick={() => setCollapsed((previous) => !previous)}
                />
              }
            />
            <TooltipContent side="bottom" sideOffset={8} aria-hidden="true">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
          <SidebarContent
            collapsed={collapsed}
            onInvite={openInvite}
            onLogout={openLogout}
          />
        </AppSidebar>
        <div className="workspace-body">
          <AppHeader
            menuRef={mobileTrigger}
            mobileNavigationOpen={mobileOpen}
            onMenu={() => setMobileOpen(true)}
            onInvite={() =>
              openInvite(document.querySelector('[aria-label="User menu"]'))
            }
            credits={creditControl}
            profile={profile}
            plan={plan}
          />
          {workspace && breadcrumbs}
          <main
            id="workspace-content"
            tabIndex={-1}
            className="workspace-main"
            data-editor={workspace || undefined}
          >
            {!workspace && breadcrumbs}
            {children}
          </main>
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          ref={mobileNavigation}
          id="app-mobile-navigation"
          side="left"
          finalFocus={mobileTrigger}
          className="w-[min(280px,85vw)] bg-sidebar p-0 pt-10 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent
            collapsed={false}
            onNavigate={() => setMobileOpen(false)}
            onInvite={openInvite}
            onLogout={openLogout}
          />
        </SheetContent>
      </Sheet>

      <InviteMembersDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        returnFocus={() => inviteTrigger.current ?? false}
      />
      <AppLogoutDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        onSignOut={(onSuccess) => logoutProduct({ onSuccess })}
        finalFocus={logoutTrigger}
      />
    </div>
  );
}
