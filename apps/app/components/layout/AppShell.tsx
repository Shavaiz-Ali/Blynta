"use client";

import {
  useRef,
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
  UserPlus,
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
  credits,
  onNavigate,
  onInvite,
}: {
  collapsed: boolean;
  credits: ReactNode;
  onNavigate?: () => void;
  onInvite: (button: HTMLButtonElement) => void;
}) {
  const pathname = usePathname();

  const inset = collapsed ? "px-2.5" : "px-3";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("shrink-0 pb-3 pt-3", inset)}>
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={cn(
            "flex min-h-9 items-center gap-2 rounded-md",
            collapsed ? "justify-center" : "w-fit px-2",
          )}
          aria-label="Blynta home"
        >
          <Image
            src="/blynta-workspace-mark.svg"
            width={21}
            height={26}
            alt=""
            loading="eager"
          />
          {!collapsed && (
            <span className="text-[1.4375rem] font-bold leading-none tracking-[-0.055em]">
              Blynta
            </span>
          )}
        </Link>
        <AppButton
          nativeButton={false}
          render={<Link href={newProjectHref} onClick={onNavigate} />}
          aria-label="Create clips"
          title={collapsed ? "Create clips" : undefined}
          className={cn(
            "mt-4 h-9 w-full rounded-md font-semibold shadow-none hover:bg-(--primary-hover)",
            collapsed && "mx-auto flex w-9 px-0",
          )}
          icon={<Plus className="size-4" aria-hidden="true" />}
        >
          {!collapsed && "Create clips"}
        </AppButton>
      </div>

      <div className="workspace-navigation-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <nav
          aria-label="Workspace navigation"
          className={cn(
            "space-y-3.5 pb-2 pt-1",
            inset,
          )}
        >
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

      <div className={cn("shrink-0 space-y-1 pb-3 pt-2", inset)}>
        <AppButton
          variant="ghost"
          onClick={(event) => onInvite(event.currentTarget)}
          aria-label="Invite people"
          aria-haspopup="dialog"
          title={collapsed ? "Invite people" : undefined}
          className={cn(
            "h-9 w-full justify-start gap-2.5 rounded-md px-2.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
            collapsed && "mx-auto flex w-9 justify-center px-0",
          )}
          icon={<UserPlus className="size-4" aria-hidden="true" />}
        >
          {!collapsed && "Invite people"}
        </AppButton>
        {credits}
      </div>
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
  const inviteTrigger = useRef<HTMLElement | null>(null);
  function openInvite(trigger: HTMLElement | null) {
    inviteTrigger.current = trigger;
    setInviteOpen(true);
  }
  const plan = credits.data?.plan ?? profile?.plan;

  const creditControl = (iconOnly: boolean) => (
    <AppCreditsControl
      appearance={iconOnly ? "icon" : "compact"}
      triggerClassName={
        iconOnly
          ? "size-9 rounded-md border-0 bg-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-primary [&_svg]:size-4"
          : "hover:bg-sidebar-accent"
      }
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
        className={cn(
          "h-full motion-reduce:transition-none",
          collapsed ? "w-16" : "w-[228px] lg:w-[228px]",
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          credits={creditControl(collapsed)}
          onInvite={openInvite}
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
            onInvite={openInvite}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AppHeader
          collapsed={collapsed}
          mobileNavigationOpen={mobileOpen}
          onCollapse={() => setCollapsed((previous) => !previous)}
          onMenu={() => setMobileOpen(true)}
          onInvite={() =>
            openInvite(document.querySelector('[aria-label="User menu"]'))
          }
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

      <InviteMembersDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        returnFocus={() => inviteTrigger.current ?? false}
      />
    </div>
  );
}
