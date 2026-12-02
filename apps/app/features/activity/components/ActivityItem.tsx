"use client";

import { useRef } from "react";
import Link from "next/link";
import {
  AppBadge,
  AppButton,
  AppDialog,
  AppDropdown,
  AppStatusBadge,
  type AppTableColumn,
} from "@blynta/ui";
import { DropdownMenuItem } from "@blynta/ui/primitives/dropdown-menu";
import {
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  Ellipsis,
  Film,
  Gift,
  KeyRound,
  Shield,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { formatDate } from "@/features/dashboard/utils";
import {
  ActivityCategory,
  ActivityStatus,
  ActivityType,
  type Activity,
} from "../types";

const categories = {
  [ActivityCategory.JOB]: {
    label: "Job",
    Icon: Film,
    tone: "bg-primary/10 text-primary",
  },
  [ActivityCategory.CREDIT]: {
    label: "Credits",
    Icon: Coins,
    tone: "bg-primary/10 text-primary",
  },
  [ActivityCategory.BILLING]: {
    label: "Billing",
    Icon: CreditCard,
    tone: "bg-muted text-foreground",
  },
  [ActivityCategory.REFERRAL]: {
    label: "Referral",
    Icon: Gift,
    tone: "bg-muted text-foreground",
  },
  [ActivityCategory.AUTH]: {
    label: "Account",
    Icon: UserRound,
    tone: "bg-info/10 text-info",
  },
  [ActivityCategory.ACCOUNT]: {
    label: "Account",
    Icon: UserRound,
    tone: "bg-info/10 text-info",
  },
  [ActivityCategory.SYSTEM]: {
    label: "System",
    Icon: Shield,
    tone: "bg-muted text-foreground",
  },
};

const eventIcons: Partial<
  Record<ActivityType, { Icon: typeof Film; tone: string }>
> = {
  [ActivityType.CLIP_DOWNLOAD]: {
    Icon: Download,
    tone: "bg-primary/10 text-primary",
  },
  [ActivityType.CLIP_DELETE]: {
    Icon: Trash2,
    tone: "bg-destructive/10 text-destructive",
  },
  [ActivityType.JOB_DELETE]: {
    Icon: Trash2,
    tone: "bg-destructive/10 text-destructive",
  },
  [ActivityType.JOB_COMPLETE]: {
    Icon: CheckCircle2,
    tone: "bg-success/10 text-success",
  },
  [ActivityType.JOB_FAIL]: {
    Icon: TriangleAlert,
    tone: "bg-destructive/10 text-destructive",
  },
  [ActivityType.AUTH_PASSWORD_CHANGE]: {
    Icon: KeyRound,
    tone: "bg-info/10 text-info",
  },
  [ActivityType.AUTH_PASSWORD_RESET_COMPLETE]: {
    Icon: KeyRound,
    tone: "bg-info/10 text-info",
  },
};

const statuses = {
  [ActivityStatus.SUCCESS]: { label: "Success", tone: "success" },
  [ActivityStatus.FAILED]: { label: "Failed", tone: "destructive" },
  [ActivityStatus.PENDING]: { label: "Processing", tone: "warning" },
  [ActivityStatus.CANCELLED]: { label: "Cancelled", tone: "neutral" },
} as const;

const detailFields = [
  ["sourcePlatform", "Platform"],
  ["clipCount", "Generated clips"],
  ["amount", "Credit amount"],
  ["plan", "Plan"],
  ["creditsGranted", "Credits granted"],
  ["provider", "Sign-in provider"],
  ["aiModel", "AI model"],
  ["stylePreset", "Style preset"],
  ["jobId", "Job ID"],
  ["clipId", "Clip ID"],
] as const;

function metadataText(activity: Activity, key: string) {
  const value = activity.metadata?.[key];
  if (typeof value === "number" && Number.isFinite(value))
    return value.toLocaleString();
  if (
    typeof value === "string" &&
    /^[\p{L}\p{N}][\p{L}\p{N} ._:/+-]{0,119}$/u.test(value)
  )
    return value;
  return undefined;
}

function ActivityEvent({ activity }: { activity: Activity }) {
  const { Icon, tone } =
    eventIcons[activity.type] ??
    categories[activity.category] ??
    categories.system;
  const clipCount = metadataText(activity, "clipCount");
  const platform = metadataText(activity, "sourcePlatform");
  const amount = metadataText(activity, "amount");
  const plan = metadataText(activity, "plan");
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone}`}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold" title={activity.title}>
          {activity.title}
        </p>
        {activity.description && (
          <p
            className="truncate text-xs text-muted-foreground"
            title={activity.description}
          >
            {activity.description}
          </p>
        )}
        {(clipCount || platform || amount || plan) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {platform && (
              <AppBadge variant="outline">Platform: {platform}</AppBadge>
            )}
            {clipCount && (
              <AppBadge variant="outline">
                {clipCount} {clipCount === "1" ? "clip" : "clips"}
              </AppBadge>
            )}
            {amount && (
              <AppBadge variant="outline">
                {amount} {amount === "1" ? "credit" : "credits"}
              </AppBadge>
            )}
            {plan && <AppBadge variant="outline">Plan: {plan}</AppBadge>}
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryBadge({ category }: { category: ActivityCategory }) {
  const { label, tone } = categories[category] ?? categories.system;
  return (
    <AppBadge variant="secondary" className={tone}>
      {label}
    </AppBadge>
  );
}

function StatusBadge({ status }: { status: ActivityStatus }) {
  const { label, tone } = statuses[status];
  return (
    <AppStatusBadge
      tone={tone}
      icon={
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      }
    >
      {label}
    </AppStatusBadge>
  );
}

function activityHref(rawUrl?: string) {
  const path = rawUrl?.trim();
  if (!path?.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    return;
  const origin = "https://blynta.invalid";
  const url = new URL(path, origin);
  if (url.origin !== origin || url.pathname === "/") return;
  const pathname = url.pathname.replace(/^\/dashboard\/jobs\//, "/jobs/");
  return pathname + url.search + url.hash;
}

type ViewDetails = (
  activity: Activity,
  trigger: HTMLButtonElement | null,
) => void;

function ActivityActions({
  activity,
  onView,
}: {
  activity: Activity;
  onView: ViewDetails;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const href = activityHref(activity.activityUrl);
  return (
    <AppDropdown
      align="end"
      trigger={
        <AppButton
          ref={trigger}
          variant="outline"
          size="icon-sm"
          aria-label={`Actions for ${activity.title}`}
        >
          <Ellipsis aria-hidden="true" />
        </AppButton>
      }
    >
      <DropdownMenuItem onClick={() => onView(activity, trigger.current)}>
        View Details
      </DropdownMenuItem>
      {href && (
        <DropdownMenuItem render={<Link href={href} />}>
          {activity.category === ActivityCategory.BILLING
            ? "Manage billing"
            : "Open related page"}
        </DropdownMenuItem>
      )}
    </AppDropdown>
  );
}

export function activityColumns(
  onView: ViewDetails,
): AppTableColumn<Activity>[] {
  return [
    {
      id: "event",
      label: "Event",
      cell: (activity) => <ActivityEvent activity={activity} />,
    },
    {
      id: "category",
      label: "Category",
      className: "w-[14%]",
      cell: ({ category }) => <CategoryBadge category={category} />,
    },
    {
      id: "status",
      label: "Status",
      className: "w-[15%]",
      cell: ({ status }) => <StatusBadge status={status} />,
    },
    {
      id: "date",
      label: "Date & Time",
      className: "w-[23%] whitespace-nowrap",
      cell: ({ createdAt }) => (
        <time dateTime={createdAt}>{formatDate(createdAt)}</time>
      ),
    },
    {
      id: "actions",
      label: "Actions",
      className: "w-20",
      align: "right",
      cell: (activity) => (
        <ActivityActions activity={activity} onView={onView} />
      ),
    },
  ];
}

export function ActivityDetails({
  activity,
  onClose,
  finalFocus,
}: {
  activity: Activity | null;
  onClose: () => void;
  finalFocus: () => HTMLButtonElement | false;
}) {
  return (
    <AppDialog
      open={!!activity}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={activity?.title ?? "Activity details"}
      description={activity?.description}
      finalFocus={finalFocus}
    >
      {activity && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <CategoryBadge category={activity.category} />
            <StatusBadge status={activity.status} />
          </div>
          <dl className="grid grid-cols-[minmax(6.5rem,1fr)_minmax(0,2fr)] gap-2 text-sm [&>dt]:text-muted-foreground [&>dd]:break-words">
            <dt>Date &amp; time</dt>
            <dd>
              <time dateTime={activity.createdAt}>
                {new Date(activity.createdAt).toLocaleString()}
              </time>
            </dd>
            <dt>Event ID</dt>
            <dd className="font-mono text-xs">{activity._id}</dd>
            <dt>Action</dt>
            <dd>{activity.type}</dd>
            {activity.entityId &&
              ["job", "clip", "project"].includes(
                activity.entityType ?? "",
              ) && (
                <>
                  <dt>Related ID</dt>
                  <dd className="font-mono text-xs">{activity.entityId}</dd>
                </>
              )}
            {detailFields.map(([key, label]) => {
              const value = metadataText(activity, key);
              return value === undefined ? null : (
                <DetailField key={key} label={label} value={value} />
              );
            })}
          </dl>
        </div>
      )}
    </AppDialog>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}
