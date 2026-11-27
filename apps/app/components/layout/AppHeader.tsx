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
  const { title, pageHeading } = getAppRoute(usePathname());
  const Heading = pageHeading ? "span" : "h1";
  return (
    <AppProductHeader
      {...sidebar}
      appearance="workspace"
      sidebarId="app-sidebar"
      mobileNavigationId="app-mobile-navigation"
    >
      <div data-app-header className="flex w-full min-w-0 items-center gap-2">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 flex-1 items-center gap-2.5 text-sm"
        >
          <Link
            href="/dashboard"
            className="hidden shrink-0 rounded-sm text-muted-foreground hover:text-foreground sm:inline"
          >
            Workspace
          </Link>
          <ChevronRight
            className="hidden size-3.5 shrink-0 text-muted-foreground sm:block"
            aria-hidden="true"
          />
          <Heading
            aria-current="page"
            className="truncate font-semibold text-foreground"
            title={title}
          >
            {title}
          </Heading>
        </nav>
        <AppHeaderRight profile={profile} plan={plan} onInvite={onInvite} />
      </div>
    </AppProductHeader>
  );
}
