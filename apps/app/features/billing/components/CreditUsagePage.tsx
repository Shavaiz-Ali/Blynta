"use client";

import Link from "next/link";
import { ArrowRight, Coins, Layers, Lock } from "lucide-react";
import { useCreditBalance } from "../queries";
import { CreditHistory } from "./CreditHistory";
import { PricingError, PricingHeading, SummaryMetric } from "./PricingSummary";
import styles from "./Pricing.module.css";

export function CreditUsagePage() {
  const credits = useCreditBalance();
  const balance = credits.data;

  return (
    <div data-workspace-pricing="" className={styles.page}>
      <PricingHeading title="Credit Usage">
        Track your credit balance, consumption and transaction history.
      </PricingHeading>
      <div className={styles.section}>
        {credits.isError && (
          <PricingError onRetry={() => void credits.refetch()}>
            Could not load your credit balance.
          </PricingError>
        )}
        <section
          aria-label="Credit summary"
          className={`workspace-glass-panel ${styles.summary} ${styles.usageSummary}`}
          aria-busy={credits.isPending || undefined}
        >
          <dl className={styles.metrics}>
            <SummaryMetric
              icon={<Coins aria-hidden="true" />}
              label="Available Credits"
              accent
              loading={credits.isPending}
              value={balance?.available.toLocaleString()}
            />
            <SummaryMetric
              icon={<Lock aria-hidden="true" />}
              label="Reserved Credits"
              loading={credits.isPending}
              value={balance?.reserved.toLocaleString()}
            />
            <SummaryMetric
              icon={<Layers aria-hidden="true" />}
              label="Total Used Credits"
              loading={credits.isPending}
              value={balance?.totalConsumed?.toLocaleString()}
            />
          </dl>
          <Link href="/billing?tab=plans" className={styles.viewPricing}>
            View pricing <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
        {!!balance?.paymentCreditsOwed && (
          <p className="text-sm text-warning">
            Payment credits owed {balance.paymentCreditsOwed.toLocaleString()}
          </p>
        )}
        <CreditHistory />
      </div>
    </div>
  );
}
