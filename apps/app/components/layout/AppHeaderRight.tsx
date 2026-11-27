"use client";

import { AppHeaderActions, ThemeToggle } from "@blynta/ui";
import { useSession } from "@blynta/auth/react";
import type { UserProfile } from "@/features/auth/types";
import { UserDropdown } from "@/features/dashboard/components/UserDropdown";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";

export function AppHeaderRight({
  profile,
  plan,
  onInvite,
}: {
  profile?: UserProfile;
  plan?: string;
  onInvite: () => void;
}) {
  const { data: session } = useSession();
  return (
    <AppHeaderActions
      appearance="workspace"
      theme={
        <ThemeToggle className="size-10 rounded-md border-transparent bg-transparent text-foreground [&_svg]:size-5" />
      }
      notifications={
        <NotificationBell
          indicator="dot"
          className="size-10 rounded-md text-foreground [&_svg]:size-5"
        />
      }
      account={
        <div className="sm:border-l sm:border-border/80 sm:pl-4">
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
      }
    />
  );
}
