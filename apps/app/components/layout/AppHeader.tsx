"use client";

import { usePathname } from "next/navigation";
import type { ReactNode, Ref } from "react";
import { Menu } from "lucide-react";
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
  const pathname = usePathname();
  const studioWorkspace = pathname.startsWith("/studio/");
  const {
    title,
    pageHeading,
    showHeaderTitle = true,
    projectDetails,
    clipDetails,
  } = getAppRoute(pathname);
  return (
    <header
      data-app-header=""
      data-studio-editor={studioWorkspace || undefined}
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
      {studioWorkspace && (
        <>
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-foreground">
            Beta
          </span>
          <div
            id="studio-header-actions"
            className="ml-auto hidden min-[1280px]:block"
          />
        </>
      )}
      <AppHeaderRight
        profile={profile}
        plan={plan}
        onInvite={onInvite}
        credits={credits}
      />
    </header>
  );
}
