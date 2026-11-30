"use client";

import { Coins, Lock, Plus, Minus, CircleAlert } from "lucide-react";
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
          className={`workspace-glass-panel ${styles.summary}`}
          aria-busy={credits.isPending || undefined}
        >
          <dl className={styles.metrics}>
            <SummaryMetric
              icon={<Coins aria-hidden="true" />}
              label="Credits available"
              accent
              loading={credits.isPending}
              value={balance?.available.toLocaleString()}
            />
            <SummaryMetric
              icon={<Lock aria-hidden="true" />}
              label="Reserved credits"
              loading={credits.isPending}
              value={balance?.reserved.toLocaleString()}
            />
            {typeof balance?.totalGranted === "number" && (
              <SummaryMetric
                icon={<Plus aria-hidden="true" />}
                label="Total granted"
                value={balance.totalGranted.toLocaleString()}
              />
            )}
            {typeof balance?.totalConsumed === "number" && (
              <SummaryMetric
                icon={<Minus aria-hidden="true" />}
                label="Total consumed"
                value={balance.totalConsumed.toLocaleString()}
              />
            )}
            {!!balance?.paymentCreditsOwed && (
              <SummaryMetric
                icon={<CircleAlert aria-hidden="true" />}
                label="Payment credits owed"
                value={balance.paymentCreditsOwed.toLocaleString()}
              />
            )}
          </dl>
        </section>
        <CreditHistory />
      </div>
    </div>
  );
}
