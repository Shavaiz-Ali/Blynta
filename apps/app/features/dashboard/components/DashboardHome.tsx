"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { PageContent } from "@/components/layout/PageContent";
import { useCurrentUser } from "@/features/auth/queries";
import { productionTools, ToolLink } from "@/features/production/ToolPage";
import { RecentWork } from "@/features/production/WorkHistory";
import { WelcomeDialog } from "./WelcomeDialog";

export function DashboardHome() {
  const { data: profile } = useCurrentUser();
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  return (
    <PageContent>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Home
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Start a production task or pick up where you left off.
          </p>
        </div>
        <ToolLink href="/short-clips" variant="default" className="min-h-10">
          <Plus className="size-4" aria-hidden="true" />
          New short clips
        </ToolLink>
      </div>
      <section className="space-y-3" aria-labelledby="production-tools-title">
        <h2 id="production-tools-title" className="text-lg font-semibold">
          Production tools
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.values(productionTools).map(
            ({ title, icon: Icon, description, output, href, unavailable }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="group flex h-full min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 hover:border-primary sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-selected text-primary">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">
                      {description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t pt-3">
                    <span
                      className={
                        unavailable
                          ? "text-xs text-warning"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {output}
                    </span>
                    <ArrowRight
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            ),
          )}
        </ul>
      </section>
      <RecentWork />
      {profile && (
        <WelcomeDialog
          open={profile.isWelcomed === false && !welcomeDismissed}
          onOpenChange={(open) => {
            if (!open) setWelcomeDismissed(true);
          }}
          creditsBalance={profile.creditsBalance ?? 0}
        />
      )}
    </PageContent>
  );
}
