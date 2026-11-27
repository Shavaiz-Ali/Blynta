"use client";
import Link from "next/link";
import { logoutProduct } from "@blynta/auth/client";
import { AppAccountMenu, type AppAccountIdentity } from "@blynta/ui";
export function UserDropdown({
  profile,
  onInvite,
}: {
  profile: AppAccountIdentity;
  onInvite: () => void;
}) {
  return (
    <AppAccountMenu
      profile={profile}
      appearance="workspace"
      links={[
        { label: "Profile", render: <Link href="/profile" /> },
        { label: "Activity", render: <Link href="/activity" /> },
        { label: "Billing & Plan", render: <Link href="/billing" /> },
        { label: "Invite members", onClick: onInvite },
      ]}
      onSignOut={(onSuccess) => logoutProduct({ onSuccess })}
    />
  );
}
