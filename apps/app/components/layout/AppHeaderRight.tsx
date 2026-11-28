"use client";

import type { ReactNode } from "react";
import { useSession } from "@blynta/auth/react";
import type { UserProfile } from "@/features/auth/types";
import { UserDropdown } from "@/features/dashboard/components/UserDropdown";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";

export function AppHeaderRight({
  profile,
  plan,
  onInvite,
  credits,
}: {
  profile?: UserProfile;
  plan?: string;
  onInvite: () => void;
  credits: ReactNode;
}) {
  const { data: session } = useSession();
  return (
    <div className="workspace-header-actions">
      <NotificationBell
        indicator="dot"
        className="workspace-header-notifications"
      />
      {credits}
      <div className="workspace-header-account">
        <UserDropdown
          profile={{
            name: profile?.name || session?.user?.name,
            email: profile?.email || session?.user?.email,
            avatarUrl: profile?.avatarUrl || session?.user?.image,
            plan,
          }}
          onInvite={onInvite}
        />
      </div>
    </div>
  );
}
