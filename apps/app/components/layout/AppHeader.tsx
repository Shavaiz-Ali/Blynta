"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { ChevronRight, House, Menu } from "lucide-react";
import { AppButton } from "@blynta/ui";
import type { UserProfile } from "@/features/auth/types";
import { AppHeaderRight } from "./AppHeaderRight";
import { WorkspaceBrand } from "./WorkspaceBrand";
import { getAppRoute } from "./routes";

export function AppHeader({
  profile,
  plan,
  onInvite,
  credits,
  menuRef,
  mobileNavigationOpen,
  onMenu,
}: {
  menuRef: Ref<HTMLButtonElement>;
  mobileNavigationOpen: boolean;
  onMenu: () => void;
  profile?: UserProfile;
  plan?: string;
  onInvite: () => void;
  credits: ReactNode;
}) {
  const {
    title,
    pageHeading,
    showHeaderTitle = true,
    projectDetails,
    clipDetails,
    breadcrumb,
  } = getAppRoute(usePathname());
  const parents =
    breadcrumb?.includeHome === false
      ? breadcrumb.parents
      : [{ title: "Home", href: "/dashboard" }, ...(breadcrumb?.parents ?? [])];
  return (
    <>
      <header
        data-app-header=""
        data-project-details={projectDetails || undefined}
        data-clip-details={clipDetails || undefined}
        className="workspace-header"
      >
        <AppButton
          ref={menuRef}
          variant="ghost"
          size="icon"
          className="workspace-mobile-menu"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-controls="app-mobile-navigation"
          aria-expanded={mobileNavigationOpen}
          onClick={onMenu}
        >
          <Menu aria-hidden="true" />
        </AppButton>
        <WorkspaceBrand className="workspace-header-brand" />
        {showHeaderTitle &&
          (pageHeading ? (
            <span className="workspace-header-title">{title}</span>
          ) : (
            <h1 className="workspace-header-title">{title}</h1>
          ))}
        <AppHeaderRight
          profile={profile}
          plan={plan}
          onInvite={onInvite}
          credits={credits}
        />
      </header>
      {breadcrumb && (
        <nav
          aria-label="Breadcrumb"
          data-project-details={projectDetails || undefined}
          data-clip-details={clipDetails || undefined}
          data-page-breadcrumb={breadcrumb.includeHome === false || undefined}
          className="workspace-breadcrumb"
        >
          <ol className="flex min-h-8 min-w-0 items-center gap-2 text-xs text-muted-foreground">
            {parents.map(({ title, href }) => (
              <li key={href} className="flex shrink-0 items-center gap-2">
                <Link
                  href={href}
                  className="inline-flex items-center gap-1.5 rounded-sm py-1.5 hover:text-foreground"
                >
                  {clipDetails && href === "/dashboard" && (
                    <House aria-hidden="true" className="size-3.5" />
                  )}
                  {title}
                </Link>
                <ChevronRight className="size-3" aria-hidden="true" />
              </li>
            ))}
            <li
              aria-current="page"
              className="min-w-0 truncate text-foreground"
            >
              {breadcrumb.current}
            </li>
          </ol>
        </nav>
      )}
    </>
  );
}
