"use client";

import * as React from "react";
import { PageContent } from "@/components/layout/PageContent";

import { AppQueryState } from "@blynta/ui";
import { useCurrentUser } from "@/features/auth";
import { ProfileIdentityCard } from "./ProfileIdentityCard";
import { ProfilePlanCard } from "./ProfilePlanCard";
import { ProfileConnectedAccountsCard } from "./ProfileConnectedAccountsCard";
import { ProfileSecurityCard } from "./ProfileSecurityCard";
import { ProfileReferralCard } from "./ProfileReferralCard";

/* Loading skeleton
─────────────────────────────────────────────────────────── */
function ProfileSkeleton() {
  return (
    <div className="space-y-4 pb-16 animate-pulse">
      <div className="rounded-xl border border-border/80 bg-card h-40" />
      <div className="rounded-xl border border-border/80 bg-card h-36" />
      <div className="rounded-xl border border-border/80 bg-card h-44" />
      <div className="rounded-xl border border-border/80 bg-card h-32" />
      <div className="rounded-xl border border-border/80 bg-card h-64" />
    </div>
  );
}

/* ───────────────────────────────────────────────────────────
   Main page
─────────────────────────────────────────────────────────── */
export function ProfilePage() {
  const { data: profile, isLoading, refetch, isFetching } = useCurrentUser();

  return (
    <PageContent>
      {isLoading ? (
        <ProfileSkeleton />
      ) : !profile ? (
        <AppQueryState
          title="Your profile couldn’t be loaded"
          description="The account service may be offline. Try again shortly to load your profile and settings."
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Profile</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your identity and account access.
            </p>
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <div className="space-y-5">
              <ProfileIdentityCard profile={profile} />
              <ProfileSecurityCard profile={profile} />
            </div>
            <div className="space-y-5">
              <ProfilePlanCard profile={profile} />
              <ProfileConnectedAccountsCard profile={profile} />
              <ProfileReferralCard />
            </div>
          </div>
        </div>
      )}
    </PageContent>
  );
}
