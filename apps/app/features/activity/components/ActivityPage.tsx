"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import Link from "next/link";
import { useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  AppButton,
  AppListEmptyState,
  AppQueryState,
  AppSkeleton,
  AppTable,
} from "@blynta/ui";
import {
  Activity as ActivityIcon,
  Film as FilmIcon,
  Coins as CoinsIcon,
  CreditCard as CreditCardIcon,
  Plus as PlusIcon,
  FilterX,
  UserRoundPlus as UserPlusIcon,
  UserRound as UserIcon,
} from "lucide-react";
import { useCurrentUser } from "@/features/auth/queries";
import type { UserPlan } from "@/features/auth/types";
import { PageContent } from "@/components/layout/PageContent";
import { InviteMembersDialog } from "@/features/dashboard/components/InviteMembersDialog";
import { ActivityFilterBar } from "./ActivityFilterBar";
import { activityColumns, ActivityDetails } from "./ActivityItem";
import { useActivities, useActivityStats } from "../queries";
import {
  ActivityCategory,
  type Activity,
  type ActivityStatus,
  type ListActivitiesOptions,
} from "../types";
import styles from "./Activity.module.css";

function EmptyState({
  category,
  hasQueryFilters,
  plan,
  onReset,
  onInvite,
}: {
  category: ListActivitiesOptions["category"];
  hasQueryFilters: boolean;
  plan: UserPlan;
  onReset: () => void;
  onInvite: () => void;
}) {
  const router = useRouter();

  const content = useMemo(() => {
    if (hasQueryFilters) {
      return {
        title: "No activity matching filters",
        description:
          "Try changing your search keywords or status to find what you're looking for.",
        buttonLabel: "Reset All Filters",
        icon: <ActivityIcon className="h-6 w-6 text-muted-foreground" />,
        buttonIcon: <FilterX className="h-3.5 w-3.5" />,
        action: onReset,
        variant: "outline" as const,
      };
    }

    switch (category) {
      case ActivityCategory.REFERRAL:
        return {
          title: "No referral activity yet",
          description:
            "Invite friends to Blynta and earn bonus credits when they join through your referral link.",
          buttonLabel: "Invite now",
          icon: <UserPlusIcon className="h-6 w-6 text-primary" />,
          buttonIcon: <UserPlusIcon className="h-3.5 w-3.5" />,
          action: onInvite,
          variant: "default" as const,
        };
      case ActivityCategory.JOB:
        return {
          title: "No video jobs yet",
          description:
            "Turn a long video into polished, shareable clips and your processing history will appear here.",
          buttonLabel: "Create clips now",
          icon: <FilmIcon className="h-6 w-6 text-primary" />,
          buttonIcon: <PlusIcon className="h-3.5 w-3.5" />,
          action: () => router.push("/dashboard"),
          variant: "default" as const,
        };
      case ActivityCategory.CREDIT:
        return {
          title: "No credit activity yet",
          description:
            plan === "free"
              ? "Upgrade your plan for more credits and room to create more clips."
              : "Credit usage and balance adjustments will appear here as you create clips.",
          buttonLabel: plan === "free" ? "Upgrade now" : "View billing",
          icon: <CoinsIcon className="h-6 w-6 text-primary" />,
          buttonIcon: <CreditCardIcon className="h-3.5 w-3.5" />,
          action: () => router.push("/billing"),
          variant: "default" as const,
        };
      case ActivityCategory.BILLING:
        return {
          title: "No billing activity yet",
          description:
            plan === "free"
              ? "Choose a paid plan when you need more credits and higher creation limits."
              : "Plan changes, renewals, and payment events will appear here.",
          buttonLabel: plan === "free" ? "Upgrade now" : "Manage billing",
          icon: <CreditCardIcon className="h-6 w-6 text-primary" />,
          buttonIcon: <CreditCardIcon className="h-3.5 w-3.5" />,
          action: () => router.push("/billing"),
          variant: "default" as const,
        };
      case "account-auth":
        return {
          title: "No account activity yet",
          description:
            "Profile, sign-in, and security events will appear here as they happen.",
          buttonLabel: "View profile",
          icon: <UserIcon className="h-6 w-6 text-primary" />,
          buttonIcon: <UserIcon className="h-3.5 w-3.5" />,
          action: () => router.push("/profile"),
          variant: "outline" as const,
        };
      default:
        return {
          title: "No activity recorded yet",
          description:
            "Create your first clips to start building your account activity timeline.",
          buttonLabel: "Create clips now",
          icon: <ActivityIcon className="h-6 w-6 text-primary" />,
          buttonIcon: <PlusIcon className="h-3.5 w-3.5" />,
          action: () => router.push("/dashboard"),
          variant: "default" as const,
        };
    }
  }, [category, hasQueryFilters, onInvite, onReset, plan, router]);

  return (
    <AppListEmptyState
      icon={content.icon}
      title={content.title}
      description={content.description}
    >
      <AppButton
        variant={content.variant}
        size="sm"
        onClick={content.action}

        icon={content.buttonIcon}
      >
        {content.buttonLabel}
      </AppButton>
    </AppListEmptyState>
  );
}

const PAGE_SIZE = 15;

function ActivitySummary() {
  const stats = useActivityStats();
  const data = stats.data;
  const metrics = [
    {
      label: "Total Events",
      value: data?.total,
      Icon: ActivityIcon,
      context: "Lifetime activity",
    },
    {
      label: "Jobs & Clips",
      value: data?.jobsCount,
      Icon: FilmIcon,
      context: data && `${data.jobsCompleted.toLocaleString()} completed jobs`,
    },
    {
      label: "Credits Used",
      value: data?.creditsUsed,
      Icon: CoinsIcon,
      context: "Recorded credit deductions",
    },
    {
      label: "Billing Events",
      value: data?.billingEvents,
      Icon: CreditCardIcon,
      context: "Payments and plan changes",
    },
  ];

  return (
    <section
      aria-label="Activity summary"
      aria-busy={stats.isPending || undefined}
    >
      <dl className={styles.summary}>
        {metrics.map(({ label, value, Icon, context }) => (
          <div className={styles.metric} key={label}>
            <dt>
              <span className={styles.metricIcon}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              {label}
            </dt>
            <dd>
              {stats.isPending ? (
                <AppSkeleton className="my-1.5 h-7 w-14" />
              ) : value === undefined ? (
                <p className="my-1 text-sm text-muted-foreground">
                  Unavailable
                </p>
              ) : (
                <p className={styles.metricValue}>{value.toLocaleString()}</p>
              )}
              {context && (
                <p className="mt-1 text-xs text-muted-foreground">{context}</p>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {stats.isError && (
        <div
          className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
          role="status"
        >
          <p>Could not load the activity summary.</p>
          <AppButton
            variant="ghost"
            size="sm"
            isLoading={stats.isFetching}
            onClick={() => void stats.refetch()}
          >
            Try again
          </AppButton>
        </div>
      )}
    </section>
  );
}

export function ActivityPage() {
  const { data: profile } = useCurrentUser();
  const [category, setCategory] = useState<ListActivitiesOptions["category"]>();
  const [status, setStatus] = useState<ActivityStatus>();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [activeDetails, setActiveDetails] = useState<Activity | null>(null);
  const [detailsTrigger, setDetailsTrigger] =
    useState<HTMLButtonElement | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const next = search.trim();
    if (next === appliedSearch) return;
    const timer = setTimeout(() => {
      setAppliedSearch(next);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, appliedSearch]);

  const log = useActivities({
    page,
    limit: PAGE_SIZE,
    category,
    status,
    search: appliedSearch || undefined,
  });
  const rows = log.data?.activities ?? [];
  const total = log.data?.total ?? 0;
  const totalPages = Math.max(1, log.data?.totalPages ?? 1);
  const columns = activityColumns((activity, trigger) => {
    setDetailsTrigger(trigger);
    setActiveDetails(activity);
  });

  function resetFilters() {
    setCategory(undefined);
    setStatus(undefined);
    setSearch("");
    setAppliedSearch("");
    setPage(1);
  }

  return (
    <PageContent>
      <div className={styles.page}>
        <PageHeading
          className={styles.heading}
          titleClassName=""
          title="Activity Log"
          description="Track your video processing jobs, account activity, credit usage, and billing events."
          actions={
            <AppButton
              nativeButton={false}
              role="link"
              render={<Link href="/dashboard" />}
              icon={<PlusIcon aria-hidden="true" />}
            >
              Create New Clips
            </AppButton>
          }
        />

        <ActivitySummary />

        <ActivityFilterBar
          activeCategory={category}
          onSelectCategory={(next) => {
            setCategory(next);
            setPage(1);
          }}
          activeStatus={status}
          onSelectStatus={(next) => {
            setStatus(next);
            setPage(1);
          }}
          search={search}
          onSearchChange={setSearch}
          onResetFilters={resetFilters}
        />

        <AppTable
          label="Activity events"
          scrollLabel="Scrollable activity table"
          data={rows}
          columns={columns}
          tableClassName={styles.table}
          density="compact"
          getRowKey={(activity) => activity._id}
          loadingLabel="Loading activity events"
          skeletonRows={5}
          isLoading={log.isPending}
          isFetching={log.isFetching}
          contentRef={tableRef}
          errorState={
            log.isError && (
              <AppQueryState
                title="Could not load activity"
                description="Check your connection and try again."
                onRetry={() => void log.refetch()}
                retrying={log.isFetching}
              />
            )
          }
          emptyState={
            <EmptyState
              category={category}
              hasQueryFilters={Boolean(status || appliedSearch)}
              plan={profile?.plan ?? "free"}
              onReset={resetFilters}
              onInvite={() => setInviteOpen(true)}
            />
          }
          pagination={
            total > 0
              ? {
                  page: log.data?.page ?? page,
                  totalPages,
                  total,
                  pageSize: log.data?.limit ?? PAGE_SIZE,
                  visibleCount: rows.length,
                  itemLabel: "events",
                  disabled: log.isPlaceholderData,
                  onPageChange: (next) => {
                    setPage(Math.min(Math.max(1, next), totalPages));
                    tableRef.current?.scrollIntoView({ block: "start" });
                  },
                }
              : undefined
          }
        />
      </div>
      <ActivityDetails
        activity={activeDetails}
        onClose={() => setActiveDetails(null)}
        finalFocus={() => detailsTrigger ?? false}
      />
      <InviteMembersDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </PageContent>
  );
}
