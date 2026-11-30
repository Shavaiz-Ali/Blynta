"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AppButton,
  AppSkeleton,
  AppTabs,
  AppTabsContent,
  AppTabsList,
  AppTabsTrigger,
} from "@blynta/ui";
import {
  ArrowRight,
  CalendarDays,
  Coins,
  Crown,
  Layers,
  Lock,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  PLAN,
  PLAN_LABELS,
  isPaidPlan,
  type SubscriptionPlan,
} from "@blynta/types";
import { useCurrentUser } from "@/features/auth/queries";
import { usePaddle } from "../paddle-context";
import {
  useBillingPlans,
  useCreateCheckoutSession,
  useCreditBalance,
  useCreditPackCheckout,
  useCustomerPortal,
} from "../queries";
import {
  BILLING_CHECKOUT_TOAST_ID,
  CREDIT_TAB,
  CREDIT_TAB_HASH,
  CREDIT_USAGE_HREF,
  creditTabFromHash,
} from "../constants";
import { PLAN_PRESENTATION } from "../plans";
import { CreditPacks } from "./CreditPacks";
import { HowCreditsWork } from "./HowCreditsWork";
import { PricingPlanCard } from "./PricingPlanCard";
import {
  CreditUsageLink,
  PricingCardSkeleton,
  PricingError,
  PricingHeading,
  SummaryMetric,
} from "./PricingSummary";
import styles from "./Pricing.module.css";

type PricingTab = typeof CREDIT_TAB.PLANS | typeof CREDIT_TAB.PURCHASES;

export function BillingPage() {
  const credits = useCreditBalance();
  const catalog = useBillingPlans();
  const profile = useCurrentUser();
  const paddle = usePaddle();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<PricingTab>(CREDIT_TAB.PLANS);
  const [creditsHelpOpen, setCreditsHelpOpen] = useState(false);
  const plansTab = useRef<HTMLButtonElement>(null);
  const legacyCheckout = useRef(Boolean(searchParams?.has("_ptxn")));
  const submitLock = useRef(false);
  const [pendingAction, setPendingAction] = useState<string>();
  const createCheckout = useCreateCheckoutSession();
  const customerPortal = useCustomerPortal();
  const packCheckout = useCreditPackCheckout();
  const balance = credits.data;
  const currentPlan = balance?.plan ?? profile.data?.plan;
  const paid = isPaidPlan(currentPlan);
  const allowance =
    currentPlan === PLAN.FREE
      ? (balance?.planAllocations?.free ??
        catalog.data?.find(({ id }) => id === PLAN.FREE)?.credits)
      : balance?.monthlyCredits;
  const renewal = balance?.nextRenewal
    ? new Date(balance.nextRenewal)
    : undefined;
  const nextRenewal =
    renewal && Number.isFinite(renewal.getTime())
      ? renewal.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : undefined;
  const checkoutBusy =
    paddle.status === "opening" || paddle.status === "confirming";
  const checkoutOpen =
    paddle.status === "ready" && Boolean(searchParams?.has("_ptxn"));
  const busy = Boolean(pendingAction) || checkoutBusy || checkoutOpen;

  useEffect(() => {
    // The provider removes _ptxn before resuming checkout. Keep it mounted
    // until the resumed payment has been verified or the checkout is closed.
    const syncHash = () => {
      const url = new URL(window.location.href);
      // The Pricing breadcrumb explicitly selects Plans, even when the
      // App Router restores an earlier fragment for this route.
      const legacyTab =
        url.searchParams.get("tab") === CREDIT_TAB.PLANS
          ? undefined
          : creditTabFromHash(url.hash);
      if (legacyTab === CREDIT_TAB.HISTORY) {
        if (url.searchParams.has("_ptxn")) legacyCheckout.current = true;
        if (
          legacyCheckout.current &&
          paddle.status !== "verified" &&
          paddle.status !== "closed"
        )
          return;
        const params = url.searchParams.toString();
        router.replace(
          params ? `${CREDIT_USAGE_HREF}?${params}` : CREDIT_USAGE_HREF,
        );
        return;
      }
      setTab(
        legacyTab === CREDIT_TAB.PURCHASES
          ? CREDIT_TAB.PURCHASES
          : CREDIT_TAB.PLANS,
      );
    };
    queueMicrotask(syncHash);
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [paddle.status, router]);

  function selectTab(value: string) {
    if (value !== CREDIT_TAB.PLANS && value !== CREDIT_TAB.PURCHASES) return;
    setTab(value);
    const url = new URL(window.location.href);
    url.searchParams.delete("tab");
    url.hash = CREDIT_TAB_HASH[value];
    window.history.replaceState(null, "", url);
  }

  async function runBillingAction(
    action: string,
    run: () => Promise<unknown>,
    fallback: string,
    canRetry = true,
  ) {
    if (submitLock.current || checkoutBusy || checkoutOpen) return;
    submitLock.current = true;
    setPendingAction(action);
    try {
      await run();
    } catch (error) {
      toast.error(
        error instanceof Error && error.message ? error.message : fallback,
        {
          id: canRetry ? BILLING_CHECKOUT_TOAST_ID : undefined,
          action: canRetry
            ? {
                label: "Retry",
                onClick: () => void runBillingAction(action, run, fallback),
              }
            : undefined,
        },
      );
    } finally {
      submitLock.current = false;
      setPendingAction(undefined);
    }
  }

  function manageSubscription(action = "subscription") {
    void runBillingAction(
      action,
      () => customerPortal.mutateAsync(),
      "Could not open the customer portal.",
      false,
    );
  }

  function changePlan(target: SubscriptionPlan) {
    if (!currentPlan || target === currentPlan) return;
    if (paid) manageSubscription(target);
    else if (isPaidPlan(target)) {
      void runBillingAction(
        target,
        () => createCheckout.mutateAsync({ plan: target }),
        "Could not start subscription checkout.",
      );
    }
  }

  function purchasePack(packId: string) {
    void runBillingAction(
      `pack:${packId}`,
      () => packCheckout.mutateAsync(packId),
      "Could not start credit checkout.",
    );
  }

  return (
    <div data-workspace-pricing="" className={styles.page}>
      <PricingHeading title="Pricing">
        Choose a plan or buy additional credits to keep creating.
      </PricingHeading>
      <AppTabs value={tab} onValueChange={selectTab} className={styles.tabs}>
        <div className={styles.tabBar}>
          <AppTabsList
            aria-label="Pricing options"
            className={styles.tabList}
            variant="primary"
          >
            <AppTabsTrigger
              ref={plansTab}
              value={CREDIT_TAB.PLANS}
              variant="primary"
              className={styles.tab}
            >
              <Crown aria-hidden="true" className="size-5" /> Plans
            </AppTabsTrigger>
            <AppTabsTrigger
              value={CREDIT_TAB.PURCHASES}
              variant="primary"
              className={styles.tab}
            >
              <Layers aria-hidden="true" className="size-5" /> Buy Credits
            </AppTabsTrigger>
          </AppTabsList>
          <AppButton
            variant="ghost"
            size="sm"
            className="w-fit text-muted-foreground"
            onClick={() => setCreditsHelpOpen(true)}
          >
            How credits work
          </AppButton>
        </div>
        {credits.isError && (
          <PricingError onRetry={() => void credits.refetch()}>
            Could not load your credit balance.
          </PricingError>
        )}
        {checkoutBusy && (
          <p className={styles.status} role="status">
            {paddle.status === "confirming"
              ? "Verifying your payment…"
              : "Opening checkout…"}
          </p>
        )}
        <AppTabsContent value={CREDIT_TAB.PLANS} className={styles.panel}>
          <section
            aria-label="Subscription summary"
            className={`workspace-glass-panel ${styles.summary}`}
            aria-busy={credits.isPending || undefined}
          >
            <dl className={styles.metrics}>
              <SummaryMetric
                icon={<Crown aria-hidden="true" />}
                label="Current plan"
                accent
                loading={!currentPlan && profile.isPending && credits.isPending}
                value={currentPlan ? PLAN_LABELS[currentPlan] : undefined}
              />
              <SummaryMetric
                icon={<Zap aria-hidden="true" />}
                label="Credits available"
                accent
                loading={credits.isPending}
                value={balance?.available.toLocaleString()}
              />
              {!!balance?.reserved && (
                <SummaryMetric
                  icon={<Lock aria-hidden="true" />}
                  label="Reserved credits"
                  value={balance.reserved.toLocaleString()}
                />
              )}
              <SummaryMetric
                icon={<Layers aria-hidden="true" />}
                label="Included credits"
                loading={credits.isPending}
                value={
                  allowance === undefined
                    ? undefined
                    : `${allowance.toLocaleString()} ${currentPlan === PLAN.FREE ? "one-time" : "/ month"}`
                }
              />
              {paid && (
                <SummaryMetric
                  icon={<CalendarDays aria-hidden="true" />}
                  label="Next renewal"
                  loading={credits.isPending}
                  value={nextRenewal}
                />
              )}
            </dl>
            <div className={styles.summaryActions}>
              {paid && (
                <AppButton
                  variant="outline"
                  size="sm"
                  className="workspace-glass-control w-fit"
                  disabled={busy}
                  isLoading={pendingAction === "subscription"}
                  onClick={() => manageSubscription()}
                >
                  Manage subscription
                </AppButton>
              )}
              <CreditUsageLink />
            </div>
          </section>
          <section
            aria-labelledby="pricing-plans-heading"
            className={styles.section}
          >
            <h2 id="pricing-plans-heading" className="sr-only">
              Subscription plans
            </h2>
            <p className="text-sm font-medium text-muted-foreground">
              Monthly billing
            </p>
            {catalog.isError && (
              <PricingError onRetry={() => void catalog.refetch()}>
                Could not load subscription prices.
              </PricingError>
            )}
            <div
              className={styles.planGrid}
              aria-busy={catalog.isPending || undefined}
            >
              {catalog.isPending ? (
                <>
                  <span role="status" className="sr-only">
                    Loading subscription plans
                  </span>
                  {PLAN_PRESENTATION.map(({ id }) => (
                    <PricingCardSkeleton key={id} />
                  ))}
                </>
              ) : (
                PLAN_PRESENTATION.map((plan) => (
                  <PricingPlanCard
                    key={plan.id}
                    plan={plan}
                    catalog={
                      catalog.isError
                        ? undefined
                        : catalog.data?.find(({ id }) => id === plan.id)
                    }
                    currentPlan={currentPlan}
                    pending={pendingAction === plan.id}
                    busy={busy || catalog.isError}
                    onChange={changePlan}
                  />
                ))
              )}
            </div>
            <p className={styles.support}>
              Need a custom volume plan?{" "}
              <Link
                href="mailto:support@blynta.com"
                className="font-medium text-foreground underline underline-offset-3"
              >
                Contact support
              </Link>
            </p>
          </section>
        </AppTabsContent>
        <AppTabsContent value={CREDIT_TAB.PURCHASES} className={styles.panel}>
          <section
            aria-label="Credit balance"
            className={`workspace-glass-panel ${styles.callout}`}
            aria-busy={credits.isPending || undefined}
          >
            <div className={styles.balance}>
              <span className={styles.iconTile} data-accent="">
                <Coins aria-hidden="true" />
              </span>
              <div>
                <p>Your current balance</p>
                {credits.isPending ? (
                  <AppSkeleton className="mt-1 h-8 w-32 max-w-full" />
                ) : (
                  <strong>
                    {balance
                      ? `${balance.available.toLocaleString()} credits`
                      : "Unavailable"}
                  </strong>
                )}
              </div>
            </div>
            <p className={styles.balanceDescription}>
              <Zap aria-hidden="true" className="size-5" />
              <span>Use credits across AI Clips and Blynta Studio.</span>
            </p>
            <CreditUsageLink />
          </section>
          <CreditPacks
            busy={busy}
            pendingPack={
              packCheckout.isPending ? packCheckout.variables : undefined
            }
            onPurchase={purchasePack}
          />
          <section
            className={`workspace-glass-panel ${styles.callout} ${styles.subscriptionPrompt}`}
          >
            <span className={styles.iconTile} data-accent="">
              <Sparkles aria-hidden="true" />
            </span>
            <div>
              <h2>Need more credits?</h2>
              <p>
                Explore subscription plans for a recurring credit allowance and
                additional features.
              </p>
            </div>
            <AppButton
              variant="outline"
              size="sm"
              className="workspace-glass-control w-fit"
              icon={<ArrowRight aria-hidden="true" className="size-4" />}
              iconPosition="right"
              onClick={() => {
                selectTab(CREDIT_TAB.PLANS);
                plansTab.current?.focus();
              }}
            >
              View plans
            </AppButton>
          </section>
        </AppTabsContent>
      </AppTabs>
      <HowCreditsWork
        open={creditsHelpOpen}
        onOpenChange={setCreditsHelpOpen}
        balance={balance}
      />
    </div>
  );
}
