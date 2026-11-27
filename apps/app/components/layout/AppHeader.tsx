"use client";

import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { AppProductHeader } from "@blynta/ui";
import type { UserProfile } from "@/features/auth/types";
import { AppHeaderRight } from "./AppHeaderRight";
import { getAppRoute } from "./routes";

export function AppHeader({
  profile,
  profileError,
  ...sidebar
}: {
  collapsed: boolean;
  mobileNavigationOpen: boolean;
  onCollapse: () => void;
  onMenu: () => void;
  profile?: UserProfile;
  profileError: boolean;
}) {
  const { title, pageHeading } = getAppRoute(usePathname());
  const Heading = pageHeading ? "span" : "h1";
  return (
    <AppProductHeader
      {...sidebar}
      sidebarId="app-sidebar"
      mobileNavigationId="app-mobile-navigation"
    >
      <div data-app-header className="flex w-full min-w-0 items-center gap-2">
        <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:inline-flex">
          Workspace <ChevronRight className="size-3" aria-hidden="true" />
        </span>
        <Heading
          className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
          title={title}
        >
          {title}
        </Heading>
        <AppHeaderRight profile={profile} profileError={profileError} />
      </div>
    </AppProductHeader>
  );
}
