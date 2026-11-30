"use client";

import { AppButton } from "@blynta/ui";
import { Layers } from "lucide-react";
import { useCreditPacks, type CreditPack } from "../queries";
import { formatBillingPrice } from "../format";
import { PricingCardSkeleton, PricingError } from "./PricingSummary";
import styles from "./Pricing.module.css";

function isPurchasable(pack: CreditPack) {
  return (
    pack.enabled &&
    !pack.configurationError &&
    Number.isSafeInteger(pack.credits) &&
    pack.credits > 0 &&
    Boolean(formatBillingPrice(pack.price, true))
  );
}

function savings(pack: CreditPack, packs: readonly CreditPack[]) {
  if (!pack.price || !isPurchasable(pack)) return;
  const baseline = packs
    .filter(
      (other) =>
        other.credits < pack.credits &&
        other.price?.currencyCode === pack.price?.currencyCode &&
        isPurchasable(other) &&
        Number(other.price?.amount) > 0,
    )
    .sort(
      (a, b) =>
        a.credits - b.credits ||
        Number(a.price?.amount) - Number(b.price?.amount),
    )[0];
  if (!baseline?.price) return;
  const baseRate = Number(baseline.price.amount) / baseline.credits;
  const rate = Number(pack.price.amount) / pack.credits;
  const percent = Math.floor(
    ((baseRate - rate) / baseRate) * 100 + Number.EPSILON * 100,
  );
  if (percent > 0) return { percent, credits: baseline.credits };
}

function CreditPackCard({
  pack,
  comparison,
  pending,
  disabled,
  catalogError,
  onPurchase,
}: {
  pack: CreditPack;
  comparison?: ReturnType<typeof savings>;
  pending: boolean;
  disabled: boolean;
  catalogError: boolean;
  onPurchase: (packId: string) => void;
}) {
  const quantity = pack.credits.toLocaleString();
  const price =
    !catalogError && isPurchasable(pack)
      ? formatBillingPrice(pack.price, true)
      : undefined;
  const rate = price
    ? formatBillingPrice(pack.price, false, pack.credits)
    : undefined;

  return (
    <article className={`workspace-glass-panel ${styles.card} ${styles.pack}`}>
      <Layers aria-hidden="true" className="size-7" />
      <div>
        <h3>{quantity} Credits</h3>
        <p className="text-muted-foreground">One-time purchase</p>
      </div>
      <div>
        {price ? (
          <p className={styles.price}>
            <strong>{price}</strong>
          </p>
        ) : (
          <p className={styles.priceUnavailable}>Unavailable</p>
        )}
        {rate && (
          <p className="text-sm text-muted-foreground">{rate} per credit</p>
        )}
      </div>
      {price && comparison && (
        <p className={styles.savings}>
          <strong>{comparison.percent}% less per credit</strong>
          <span>
            {" "}
            Compared with the {comparison.credits.toLocaleString()}-credit pack.
          </span>
        </p>
      )}
      <AppButton
        className="workspace-glass-control mt-auto min-h-11 w-full"
        variant="outline"
        disabled={!price || disabled}
        aria-label={`Buy ${quantity} credits`}
        isLoading={pending}
        onClick={() => {
          if (price && !disabled) onPurchase(pack.id);
        }}
      >
        {price ? "Buy credits" : "Unavailable"}
      </AppButton>
    </article>
  );
}

export function CreditPacks({
  busy,
  pendingPack,
  onPurchase,
}: {
  busy: boolean;
  pendingPack?: string;
  onPurchase: (packId: string) => void;
}) {
  const packs = useCreditPacks();
  const items = packs.data ?? [];
  return (
    <section
      id="buy-credits"
      aria-labelledby="credit-packs-heading"
      className={styles.section}
    >
      <h2 id="credit-packs-heading">Choose a credit pack</h2>
      {packs.isError && (
        <PricingError onRetry={() => void packs.refetch()}>
          Could not load credit packs.
        </PricingError>
      )}
      {packs.isPending ? (
        <div className={styles.packGrid} role="status">
          <span className="sr-only">Loading credit packs</span>
          {Array.from({ length: 4 }, (_, index) => (
            <PricingCardSkeleton key={index} />
          ))}
        </div>
      ) : items.length ? (
        <div className={styles.packGrid}>
          {items.map((pack) => (
            <CreditPackCard
              key={pack.id}
              pack={pack}
              comparison={savings(pack, items)}
              pending={pendingPack === pack.id}
              disabled={busy}
              catalogError={packs.isError}
              onPurchase={onPurchase}
            />
          ))}
        </div>
      ) : (
        !packs.isError && (
          <p className={`workspace-glass-panel ${styles.empty}`}>
            There are no credit packs available to purchase right now.
          </p>
        )
      )}
    </section>
  );
}
