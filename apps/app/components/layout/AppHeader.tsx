"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppProductHeader } from "@blynta/ui";
import type { UserProfile } from "@/features/auth/types";
import { AppHeaderRight } from "./AppHeaderRight";
import { getAppRoute } from "./routes";

export function AppHeader({
  profile,
  plan,
  onInvite,
  ...sidebar
}: {
  collapsed: boolean;
  mobileNavigationOpen: boolean;
  onCollapse: () => void;
  onMenu: () => void;
  profile?: UserProfile;
  plan?: string;
  onInvite: () => void;
}) {
  const { title, pageHeading, breadcrumb } = getAppRoute(usePathname());
  const Heading = pageHeading ? "span" : "h1";
  return (
    <>
      <AppProductHeader
        {...sidebar}
        appearance="workspace"
        sidebarId="app-sidebar"
        mobileNavigationId="app-mobile-navigation"
      >
        <div data-app-header className="flex w-full min-w-0 items-center gap-2">
          <Heading
            className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground"
            title={title}
          >
            {title}
          </Heading>
          <AppHeaderRight profile={profile} plan={plan} onInvite={onInvite} />
        </div>
      </AppProductHeader>
      {breadcrumb && (
        <nav
          aria-label="Breadcrumb"
          className="shrink-0 border-b border-border/65 bg-background px-4 xl:px-6"
        >
          <ol className="flex min-h-8 min-w-0 items-center gap-2 text-xs text-muted-foreground">
            {[
              { title: "Home", href: "/dashboard" },
              ...breadcrumb.parents,
            ].map(({ title, href }) => (
              <li key={href} className="flex shrink-0 items-center gap-2">
                <Link
                  href={href}
                  className="rounded-sm py-1.5 hover:text-foreground"
                >
                  {title}
                </Link>
                <ChevronRight className="size-3" aria-hidden="true" />
              </li>
            ))}
            <li aria-current="page" className="min-w-0 truncate text-foreground">
              {breadcrumb.current}
            </li>
          </ol>
        </nav>
      )}
    </>
  );
}
