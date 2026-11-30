import { AppButton } from "@blynta/ui";
import { Check, Crown, Star, Zap } from "lucide-react";
import {
  PLAN,
  PLAN_LABELS,
  getPlanChangeType,
  type BillingPlan,
  type SubscriptionPlan,
} from "@blynta/types";
import {
  planActionLabel,
  planAllowanceText,
  type PlanPresentation,
} from "../plans";
import { formatBillingPrice } from "../format";
import styles from "./Pricing.module.css";

export function PricingPlanCard({
  plan,
  catalog,
  currentPlan,
  pending,
  busy,
  onChange,
}: {
  plan: PlanPresentation;
  catalog?: BillingPlan;
  currentPlan?: SubscriptionPlan;
  pending: boolean;
  busy: boolean;
  onChange: (target: SubscriptionPlan) => void;
}) {
  const change = currentPlan && getPlanChangeType(currentPlan, plan.id);
  const price = formatBillingPrice(catalog?.price, false);
  const recommended = "badge" in plan ? plan.badge : undefined;
  const available = Boolean(currentPlan && catalog?.enabled && price);
  const canChange =
    available && (change !== "downgrade" || plan.id === PLAN.FREE);
  const actionLabel =
    available && currentPlan
      ? change === "downgrade" && plan.id === PLAN.FREE
        ? "Manage cancellation"
        : planActionLabel(currentPlan, plan.id)
      : "Unavailable";
  const Icon = plan.Icon;

  return (
    <article
      className={`workspace-glass-panel ${styles.card}`}
      data-recommended={recommended ? "" : undefined}
    >
      {recommended && (
        <span className={styles.recommendation}>
          <Star aria-hidden="true" className="size-3.5 fill-current" />
          {recommended}
        </span>
      )}
      <div className={styles.cardHeading}>
        <span className={styles.iconTile}>
          <Icon aria-hidden="true" />
        </span>
        <div>
          <h3>{PLAN_LABELS[plan.id]}</h3>
          <p>{plan.description}</p>
        </div>
      </div>
      {price ? (
        <p className={styles.price}>
          <strong>{price}</strong>
          {plan.id !== PLAN.FREE && <span>/ month</span>}
        </p>
      ) : (
        <p className={styles.priceUnavailable}>Price unavailable</p>
      )}
      {catalog && (
        <p className={styles.allowance}>
          <Zap aria-hidden="true" className="size-4" />
          {planAllowanceText(plan.id, catalog.credits, true)}
        </p>
      )}
      <ul className={styles.features}>
        {plan.features.map((feature) => (
          <li key={feature}>
            <span>
              <Check aria-hidden="true" className="size-3.5" />
            </span>
            {feature}
          </li>
        ))}
      </ul>
      {change === "current" ? (
        <p className={styles.current}>
          <Crown aria-hidden="true" className="size-4" />
          Current plan
        </p>
      ) : (
        <AppButton
          variant={recommended && canChange ? "default" : "outline"}
          className={`mt-auto min-h-11 w-full ${recommended && canChange ? styles.action : "workspace-glass-control"}`}
          disabled={!canChange || busy}
          isLoading={pending}
          onClick={() => {
            if (canChange && !busy) onChange(plan.id);
          }}
        >
          {actionLabel}
        </AppButton>
      )}
    </article>
  );
}
