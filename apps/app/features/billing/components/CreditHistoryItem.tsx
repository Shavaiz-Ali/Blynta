import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Check,
  Coins,
  Copy,
  Ellipsis,
  Lock,
  SlidersHorizontal,
  Undo2,
  Unlock,
} from "lucide-react";
import {
  AppBadge,
  AppButton,
  AppDropdown,
  AppSkeleton,
  type AppTableColumn,
} from "@blynta/ui";
import {
  CREDIT_PRODUCT,
  CREDIT_TRANSACTION_TYPE,
  type CreditTransaction,
} from "@blynta/types";
import { APP_ROUTES } from "@blynta/types/contracts";
import { toast } from "sonner";

const categories = {
  opening: { label: "Opening balance", Icon: Coins, tone: "" },
  grant: {
    label: "Credit grant",
    Icon: Coins,
    tone: "border-success/25 bg-success/10 text-success",
  },
  purchase: {
    label: "Purchase",
    Icon: ArrowUp,
    tone: "border-success/25 bg-success/10 text-success",
  },
  subscription: {
    label: "Subscription",
    Icon: CalendarDays,
    tone: "border-success/25 bg-success/10 text-success",
  },
  reserve: {
    label: "Reservation",
    Icon: Lock,
    tone: "border-warning/25 bg-warning/10 text-warning",
  },
  charge: { label: "Usage", Icon: ArrowDown, tone: "" },
  release: { label: "Release", Icon: Unlock, tone: "" },
  refund: {
    label: "Refund",
    Icon: Undo2,
    tone: "border-info/25 bg-info/10 text-info",
  },
  adjustment: { label: "Adjustment", Icon: SlidersHorizontal, tone: "" },
};

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function TransactionDescription({ entry }: { entry: CreditTransaction }) {
  const { label, Icon } = categories[entry.grantSource ?? entry.type];
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold">{entry.description || label}</p>
        <p className="truncate text-xs text-muted-foreground" title={entry._id}>
          {entry._id}
        </p>
      </div>
    </div>
  );
}

function TransactionType({ entry }: { entry: CreditTransaction }) {
  const { Icon, label, tone } = categories[entry.grantSource ?? entry.type];
  return (
    <AppBadge
      variant="outline"
      className={`gap-1.5 rounded-full bg-muted/50 px-2.5 py-1 ${tone}`}
    >
      <Icon className="size-3.5" aria-hidden="true" /> {label}
    </AppBadge>
  );
}

function TransactionStatus({ entry }: { entry: CreditTransaction }) {
  const refunded = entry.type === CREDIT_TRANSACTION_TYPE.REFUND;
  const Icon = refunded ? Undo2 : Check;
  return (
    <AppBadge
      variant="outline"
      className={`gap-1.5 rounded-full px-2.5 py-1 ${refunded ? "border-info/25 bg-info/10 text-info" : "border-success/25 bg-success/10 text-success"}`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {refunded ? "Refunded" : "Recorded"}
    </AppBadge>
  );
}

function TransactionAmount({ entry }: { entry: CreditTransaction }) {
  const holding = entry.type === CREDIT_TRANSACTION_TYPE.RESERVE;
  const releasing = entry.type === CREDIT_TRANSACTION_TYPE.RELEASE;
  const signed =
    holding || entry.type === CREDIT_TRANSACTION_TYPE.CHARGE
      ? -entry.amount
      : releasing
        ? entry.amount
        : entry.availableDelta;
  const amount = Math.abs(signed).toLocaleString();
  const sign = signed < 0 ? "−" : signed > 0 ? "+" : "";
  const tone = holding
    ? "text-warning"
    : releasing
      ? ""
      : signed > 0
        ? "text-success"
        : signed < 0
          ? "text-destructive"
          : "";
  return (
    <>
      <span className={`font-semibold tabular-nums ${tone}`}>
        {sign}
        {amount}
      </span>
      {holding && <p className="text-xs text-muted-foreground">Held</p>}
      {releasing && <p className="text-xs text-muted-foreground">Unlocked</p>}
    </>
  );
}

function ProjectLink({ entry }: { entry: CreditTransaction }) {
  return entry.product === CREDIT_PRODUCT.AI_CLIPS && entry.relatedId ? (
    <Link
      href={APP_ROUTES.job(entry.relatedId)}
      className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
    >
      View video <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </Link>
  ) : (
    <span aria-label="No linked project" className="text-muted-foreground">
      —
    </span>
  );
}

async function copyReference(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied.`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}.`);
  }
}

function TransactionActions({ entry }: { entry: CreditTransaction }) {
  return (
    <AppDropdown
      trigger={
        <AppButton
          variant="ghost"
          size="icon"
          aria-label={`Actions for transaction ${entry._id}`}
        >
          <Ellipsis className="size-4" aria-hidden="true" />
        </AppButton>
      }
      items={[
        {
          label: "Copy transaction ID",
          icon: <Copy className="size-4" aria-hidden="true" />,
          onClick: () => void copyReference(entry._id, "Transaction ID"),
        },
        ...(entry.operationId
          ? [
              {
                label: "Copy operation ID",
                onClick: () =>
                  void copyReference(entry.operationId, "Operation ID"),
              },
            ]
          : []),
        ...(entry.relatedId && entry.product !== CREDIT_PRODUCT.AI_CLIPS
          ? [
              {
                label: "Copy reference",
                onClick: () =>
                  void copyReference(entry.relatedId!, "Reference"),
              },
            ]
          : []),
      ]}
    />
  );
}

export const creditHistoryColumns: AppTableColumn<CreditTransaction>[] = [
  {
    id: "transaction",
    label: "Transaction",
    className: "w-[26%]",
    cell: (entry) => <TransactionDescription entry={entry} />,
    skeleton: (
      <div className="flex items-center gap-3">
        <AppSkeleton className="size-8 rounded-full" />
        <AppSkeleton className="h-5 w-2/3" />
      </div>
    ),
  },
  {
    id: "type",
    label: "Type",
    className: "w-[15%]",
    cell: (entry) => <TransactionType entry={entry} />,
  },
  {
    id: "project",
    label: "Project",
    className: "w-[14%]",
    cell: (entry) => <ProjectLink entry={entry} />,
  },
  {
    id: "credits",
    label: "Credits",
    align: "right",
    className: "w-[9%]",
    cell: (entry) => <TransactionAmount entry={entry} />,
  },
  {
    id: "date",
    label: "Date & time",
    className: "w-[18%]",
    cell: (entry) => (
      <time dateTime={entry.createdAt}>
        {dateTime.format(new Date(entry.createdAt))}
      </time>
    ),
  },
  {
    id: "status",
    label: "Status",
    className: "w-[12%]",
    cell: (entry) => <TransactionStatus entry={entry} />,
  },
  {
    id: "actions",
    label: "Actions",
    align: "center",
    className: "w-16",
    cell: (entry) => <TransactionActions entry={entry} />,
  },
];
