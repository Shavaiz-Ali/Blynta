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
import {
  ArrowUpRight,
  CalendarDays,
  Captions,
  Clapperboard,
  FileText,
  Film,
  House,
  Layers,
  PanelLeft,
  Plus,
  Scissors,
  Share2,
  Sparkles,
  SquarePlay,
  Upload,
  UserPlus,
} from "lucide-react";
import {
  AppButton,
  AppCreditsControl,
  AppSidebar,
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
import { cn } from "@/lib/utils";
import { AppHeader } from "./AppHeader";
import {
  creationInputId,
  focusCreation,
  getAppRoute,
  homeCreationHref,
  newProjectHref,
} from "./routes";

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
      { label: "Jobs", href: "/job-history", icon: Layers },
    ],
  },
  {
    title: "Creative tools",
    items: [
      { label: "Short Clips", href: newProjectHref, icon: Scissors },
      { label: "Long Clips", href: "/long-clips", icon: SquarePlay },
      { label: "Add Captions", href: "/captions", icon: Captions },
      { label: "Transcription", href: "/transcription", icon: FileText },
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
    title: "Publishing",
    items: [
      { label: "Publications", href: "/publications", icon: Upload },
      { label: "Calendar", href: "/calendar", icon: CalendarDays },
      { label: "Social Accounts", href: "/social-accounts", icon: Share2 },
    ],
  },
];

function SidebarContent({
  collapsed,
  onNavigate,
  onToggle,
  onInvite,
  onCreate,
}: {
  collapsed: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  onInvite: (button: HTMLButtonElement) => void;
  onCreate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="workspace-rail-content">
      <div className="workspace-rail-top">
        <Tooltip>
          <TooltipTrigger
            render={
              <AppButton
                nativeButton={false}
                render={<Link href={homeCreationHref} />}
                aria-label="Create clips"
                className="workspace-create"
                icon={<Plus aria-hidden="true" />}
                onClick={(event) => {
                  if (pathname === "/dashboard") {
                    event.preventDefault();
                    if (onCreate) onCreate();
                    else focusCreation();
                  }
                  onNavigate?.();
                }}
              >
                {collapsed ? undefined : "Create clips"}
              </AppButton>
            }
          />
          <TooltipContent side="right">Create clips</TooltipContent>
        </Tooltip>
      </div>

      <div className="workspace-navigation-scroll">
        <nav aria-label="Workspace navigation" className="workspace-rail-nav">
          {navGroups.map(({ title, items }) => (
            <div
              key={title}
              role="group"
              aria-label={title}
              className="flex flex-col"
            >
              {items.map((item) => (
                <AppSidebarItem
                  key={item.label}
                  label={item.label}
                  icon={<item.icon />}
                  active={isNavItemActive(pathname, item)}
                  collapsed={collapsed}
                  disabled={item.disabled}
                  href={item.href}
                  aria-label={
                    item.external && !item.disabled
                      ? "Blynta Studio (opens in a new tab)"
                      : collapsed
                        ? item.label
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
            </div>
          ))}
        </nav>
      </div>

      <div className="workspace-rail-footer">
        <Tooltip>
          <TooltipTrigger
            render={
              <AppButton
                variant="ghost"
                onClick={(event) => onInvite(event.currentTarget)}
                aria-label="Invite people"
                aria-haspopup="dialog"
                className="workspace-rail-button"
                icon={<UserPlus aria-hidden="true" />}
              >
                {collapsed ? undefined : "Invite people"}
              </AppButton>
            }
          />
          <TooltipContent side="right">Invite people</TooltipContent>
        </Tooltip>
        {onToggle && (
          <Tooltip>
            <TooltipTrigger
              render={
                <AppButton
                  variant="ghost"
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-controls="app-sidebar"
                  aria-expanded={!collapsed}
                  onClick={onToggle}
                  className="workspace-rail-button"
                  icon={<PanelLeft aria-hidden="true" />}
                >
                  {collapsed ? undefined : "Collapse sidebar"}
                </AppButton>
              }
            />
            <TooltipContent side="right">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { workspace } = getAppRoute(usePathname());
  const { data: profile, isError } = useCurrentUser();
  const credits = useCreditBalance();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const inviteTrigger = useRef<HTMLElement | null>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const mobileNavigation = useRef<HTMLDivElement>(null);
  const creatingFromDrawer = useRef(false);
  function openInvite(trigger: HTMLElement | null) {
    inviteTrigger.current = mobileNavigation.current?.contains(trigger)
      ? mobileTrigger.current
      : trigger;
    setMobileOpen(false);
    setInviteOpen(true);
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
      <div className="workspace-body">
        <AppSidebar
          id="app-sidebar"
          collapsed={collapsed}
          data-collapsed={collapsed}
          className="workspace-rail"
        >
          <SidebarContent
            collapsed={collapsed}
            onToggle={() => setCollapsed((previous) => !previous)}
            onInvite={openInvite}
          />
        </AppSidebar>
        <main
          id="workspace-content"
          tabIndex={-1}
          className={cn("workspace-main", workspace && "lg:overflow-hidden!")}
        >
          {children}
        </main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          ref={mobileNavigation}
          id="app-mobile-navigation"
          side="left"
          finalFocus={() => {
            if (creatingFromDrawer.current) {
              creatingFromDrawer.current = false;
              return (
                document.getElementById(creationInputId) ??
                mobileTrigger.current
              );
            }
            return mobileTrigger.current;
          }}
          className="w-[min(280px,85vw)] bg-sidebar p-0 pt-10 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent
            collapsed={false}
            onCreate={() => {
              creatingFromDrawer.current = true;
            }}
            onNavigate={() => setMobileOpen(false)}
            onInvite={openInvite}
          />
        </SheetContent>
      </Sheet>

      <InviteMembersDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        returnFocus={() => inviteTrigger.current ?? false}
      />
    </div>
  );
}
