import { PageHeading } from "@/components/layout/PageHeading";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppButton, AppSkeleton } from "@blynta/ui";
import { ArrowRight } from "lucide-react";
import { CREDIT_USAGE_HREF } from "../constants";
import styles from "./Pricing.module.css";

export function PricingHeading({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <PageHeading
      className={styles.heading}
      titleClassName=""
      title={title}
      description={children}
    />
  );
}

export function CreditUsageLink() {
  return (
    <Link href={CREDIT_USAGE_HREF} className={styles.usageLink}>
      View credit usage
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

export function SummaryMetric({
  icon,
  label,
  value,
  loading = false,
  accent = false,
}: {
  icon: ReactNode;
  label: string;
  value?: ReactNode;
  loading?: boolean;
  accent?: boolean;
}) {
  return (
    <div className={styles.metric}>
      <dt>
        <span className={styles.metricIcon} data-accent={accent || undefined}>
          {icon}
        </span>
        {label}
      </dt>
      <dd>
        {loading ? (
          <AppSkeleton className="h-5 w-16" />
        ) : (
          (value ?? (
            <span className="text-sm text-muted-foreground">Unavailable</span>
          ))
        )}
      </dd>
    </div>
  );
}

export function PricingError({
  children,
  onRetry,
}: {
  children: ReactNode;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className={styles.error}>
      <p>{children}</p>
      <AppButton variant="outline" size="sm" onClick={onRetry}>
        Try again
      </AppButton>
    </div>
  );
}

export function PricingCardSkeleton() {
  return (
    <div className={`workspace-glass-panel ${styles.card}`} aria-hidden="true">
      <div className="flex items-center gap-3">
        <AppSkeleton className="size-12 rounded-xl" />
        <div className="grow space-y-2">
          <AppSkeleton className="h-6 w-1/2" />
          <AppSkeleton className="h-4 w-3/4" />
        </div>
      </div>
      <AppSkeleton className="h-10 w-28 max-w-full" />
      <AppSkeleton className="h-6 w-36 max-w-full" />
      <AppSkeleton className="h-20 w-full" />
      <AppSkeleton className="mt-auto h-11 w-full" />
    </div>
  );
}
