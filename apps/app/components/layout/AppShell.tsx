"use client";

import {
  useState,
  type ComponentType,
  type SVGProps,
  type ReactNode,
} from "react";
import Image from "next/image";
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
  Plus,
  Scissors,
  Share2,
  Sparkles,
  SquarePlay,
  Upload,
} from "lucide-react";
import {
  AppButton,
  AppCreditsControl,
  AppSidebar,
  AppSidebarItem,
} from "@blynta/ui";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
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
import { getAppRoute, newProjectHref } from "./routes";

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
      { label: "Jobs", href: "/job-history", icon: Layers },
      { label: "My Clips", href: "/my-clips", icon: Film },
    ],
  },
  {
    title: "Create",
    items: [
      { label: "Short Clips", href: newProjectHref, icon: Scissors },
      { label: "Long Clips", href: "/long-clips", icon: SquarePlay },
      { label: "Add Captions", href: "/captions", icon: Captions },
      { label: "Transcription", href: "/transcription", icon: FileText },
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
];

function SidebarContent({
  collapsed,
  credits,
  onNavigate,
}: {
  collapsed: boolean;
  credits: ReactNode;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col",
        collapsed ? "px-2" : "px-4 xl:px-5",
      )}
    >
      <div className="shrink-0 pb-4 pt-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={cn(
            "flex min-h-10 items-center gap-2.5 rounded-md",
            collapsed ? "justify-center" : "w-fit px-1",
          )}
          aria-label="Blynta home"
        >
          <Image
            src="/blynta-workspace-mark.svg"
            width={32}
            height={39}
            alt=""
          />
          {!collapsed && (
            <span className="text-[1.7rem] font-bold leading-none tracking-[-0.055em]">
              Blynta
            </span>
          )}
        </Link>
        <AppButton
          nativeButton={false}
          render={<Link href={newProjectHref} onClick={onNavigate} />}
          aria-label="Create New"
          className={cn(
            "mt-5 h-10 w-full rounded-lg font-semibold hover:bg-(--primary-hover)",
            collapsed && "mx-auto flex w-10 px-0",
          )}
          icon={<Plus className="size-5" aria-hidden="true" />}
        >
          {!collapsed && "Create New"}
        </AppButton>
      </div>

      <nav
        aria-label="Workspace navigation"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1.5 pb-3 pt-1.5 [scrollbar-width:thin]"
      >
        {navGroups.map(({ title, items }) => (
          <div
            key={title}
            className="flex flex-col gap-0.5 border-sidebar-border not-first:border-t not-first:pt-3"
          >
            {!collapsed && (
              <p className="px-1 pb-1 text-xs font-semibold uppercase text-muted-foreground">
                {title}
              </p>
            )}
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

      <div className="shrink-0 pb-4 pt-2">{credits}</div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { workspace } = getAppRoute(usePathname());
  const { data: profile, isError } = useCurrentUser();
  const credits = useCreditBalance();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const plan = credits.data?.plan ?? profile?.plan;

  const creditControl = (iconOnly: boolean) => (
    <AppCreditsControl
      appearance={iconOnly ? "icon" : "summary"}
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
      billingLink={
        <Link href="/billing" onClick={() => setMobileOpen(false)} />
      }
    />
  );

  return (
    <div className="production-shell flex h-dvh min-h-0 overflow-hidden bg-background text-foreground">
      <a
        href="#workspace-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <AppSidebar
        id="app-sidebar"
        collapsed={collapsed}
        className={cn("h-full", collapsed ? "w-16" : "w-[240px] xl:w-[252px]")}
      >
        <SidebarContent
          collapsed={collapsed}
          credits={creditControl(collapsed)}
        />
      </AppSidebar>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          id="app-mobile-navigation"
          side="left"
          finalFocus={() =>
            document.querySelector<HTMLButtonElement>(
              'button[aria-label="Open menu"]',
            )
          }
          className="w-[min(280px,85vw)] bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent
            collapsed={false}
            credits={creditControl(false)}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AppHeader
          collapsed={collapsed}
          mobileNavigationOpen={mobileOpen}
          onCollapse={() => setCollapsed((previous) => !previous)}
          onMenu={() => setMobileOpen(true)}
          onInvite={() => setInviteOpen(true)}
          profile={profile}
          plan={plan}
        />
        <main
          id="workspace-content"
          tabIndex={-1}
          className={cn(
            "min-h-0 min-w-0 w-full flex-1 overflow-y-auto",
            workspace && "lg:overflow-hidden",
          )}
        >
          {children}
        </main>
      </div>

      <InviteMembersDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </div>
  );
}
