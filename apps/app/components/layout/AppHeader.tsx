"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { ChevronRight, Menu } from "lucide-react";
import { AppButton } from "@blynta/ui";
import type { UserProfile } from "@/features/auth/types";
import { AppHeaderRight } from "./AppHeaderRight";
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
  const { title, pageHeading, breadcrumb } = getAppRoute(usePathname());
  return (
    <>
      <header data-app-header="" className="workspace-header">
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
        <Link
          href="/dashboard"
          aria-label="Blynta home"
          className="workspace-brand"
        >
          <span className="workspace-brand-mark" aria-hidden="true" />
          <span>Blynta</span>
        </Link>
        {!pageHeading && <h1 className="sr-only">{title}</h1>}
        <AppHeaderRight
          profile={profile}
          plan={plan}
          onInvite={onInvite}
          credits={credits}
        />
      </header>
      {breadcrumb && (
        <nav aria-label="Breadcrumb" className="workspace-breadcrumb">
          <ol className="flex min-h-8 min-w-0 items-center gap-2 text-xs text-muted-foreground">
            {[{ title: "Home", href: "/dashboard" }, ...breadcrumb.parents].map(
              ({ title, href }) => (
                <li key={href} className="flex shrink-0 items-center gap-2">
                  <Link
                    href={href}
                    className="rounded-sm py-1.5 hover:text-foreground"
                  >
                    {title}
                  </Link>
                  <ChevronRight className="size-3" aria-hidden="true" />
                </li>
              ),
            )}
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
