"use client";

import Link from "next/link";
import type { Highlight } from "@/features/jobs";
import type { UserPlan } from "@/features/auth/types";
import { AppButton } from "@blynta/ui";
import { CalendarIcon, SparklesIcon } from "@/features/dashboard/icons";
import styles from "./ClipDetails.module.css";

export interface AIInsightsProps {
  highlight?: Highlight;
  plan?: UserPlan;
  onSchedule: () => void;
}

export function AIInsights({ highlight, plan, onSchedule }: AIInsightsProps) {
  const reason = highlight?.reason?.trim();
  const hook = highlight?.hookText?.trim();
  return (
    <section
      aria-labelledby="clip-insight"
      className={`workspace-glass-panel ${styles.panel} ${styles.insight}`}
    >
      <header className={styles.panelHeading}>
        <div>
          <SparklesIcon
            className="mt-0.5 size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2
              id="clip-insight"
              className="text-sm font-semibold text-primary"
            >
              AI Insight
            </h2>
            <p className="text-xs text-muted-foreground">
              What makes this moment worth publishing
            </p>
          </div>
        </div>
      </header>
      {reason && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">Why this clip works</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {reason}
          </p>
        </div>
      )}
      {hook && (
        <div className={styles.hook}>
          <h3 className={styles.fieldLabel}>Opening hook</h3>
          <p className="mt-1 text-base font-semibold italic">“{hook}”</p>
        </div>
      )}
      {!reason && !hook && (
        <p className="text-sm text-muted-foreground">
          No AI insight is available for this short.
        </p>
      )}
      {plan === "free" ? (
        <Link
          href="/billing"
          className={styles.schedule + " block hover:border-primary/40"}
        >
          <p className="text-xs font-semibold uppercase text-primary">
            Create more with Pro
          </p>
          <h3 className="mt-1 text-sm font-semibold">
            More credits, HD exports and faster processing
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Upgrade when you are ready to publish more clips without slowing
            down.
          </p>
          <span className="mt-3 inline-block text-xs font-semibold text-primary">
            Explore plans <span aria-hidden="true">→</span>
          </span>
        </Link>
      ) : (
        <div className={styles.schedule}>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase text-primary">
            <CalendarIcon className="size-4" aria-hidden="true" /> Next step
          </p>
          <h3 className="mt-1 text-sm font-semibold">
            Put this short on your content calendar
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Choose a date and time now, then manage it alongside your other
            scheduled posts.
          </p>
          <AppButton
            variant="outline"
            size="sm"
            className="workspace-glass-control mt-3"
            icon={<CalendarIcon aria-hidden="true" />}
            onClick={onSchedule}
          >
            Schedule this short
          </AppButton>
        </div>
      )}
    </section>
  );
}
