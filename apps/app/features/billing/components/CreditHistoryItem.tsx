import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { AppTableColumn } from "@blynta/ui";
import {
  CREDIT_PRODUCT,
  CREDIT_TRANSACTION_TYPE,
  type CreditTransaction,
} from "@blynta/types";
import { APP_ROUTES } from "@blynta/types/contracts";
import { CREDIT_PRODUCT_OPTIONS } from "../constants";
import styles from "./Pricing.module.css";

const typeLabels = {
  [CREDIT_TRANSACTION_TYPE.RESERVE]: "Reserved",
  [CREDIT_TRANSACTION_TYPE.RELEASE]: "Released",
  [CREDIT_TRANSACTION_TYPE.CHARGE]: "Charged",
  [CREDIT_TRANSACTION_TYPE.GRANT]: "Credit grant",
  [CREDIT_TRANSACTION_TYPE.REFUND]: "Refund",
  [CREDIT_TRANSACTION_TYPE.ADJUSTMENT]: "Adjustment",
  [CREDIT_TRANSACTION_TYPE.OPENING]: "Opening balance",
};

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function TransactionTime({ createdAt }: { createdAt: string }) {
  return (
    <time dateTime={createdAt}>{dateTime.format(new Date(createdAt))}</time>
  );
}

function TransactionType({ entry }: { entry: CreditTransaction }) {
  const positive =
    entry.type === CREDIT_TRANSACTION_TYPE.GRANT ||
    entry.type === CREDIT_TRANSACTION_TYPE.REFUND;
  return (
    <span
      className={
        positive
          ? styles.positive
          : entry.type === CREDIT_TRANSACTION_TYPE.RESERVE
            ? styles.held
            : undefined
      }
    >
      {typeLabels[entry.type]}
    </span>
  );
}

function TransactionDescription({ entry }: { entry: CreditTransaction }) {
  const product = CREDIT_PRODUCT_OPTIONS.find(
    ({ value }) => value === entry.product,
  )?.label;
  const reference = entry.relatedId || entry.operationId;
  return (
    <div className="space-y-1">
      <p className="font-medium">
        {entry.description || typeLabels[entry.type]}
      </p>
      <div
        className={`flex flex-wrap items-baseline gap-x-2 ${styles.transactionMeta}`}
      >
        <span>{product}</span>
        {entry.relatedId && entry.product === CREDIT_PRODUCT.AI_CLIPS ? (
          <Link
            href={APP_ROUTES.job(entry.relatedId)}
            className="text-foreground underline-offset-3 hover:underline"
          >
            View video{" "}
            <ArrowUpRight className="inline size-3" aria-hidden="true" />
          </Link>
        ) : (
          reference && (
            <span>
              {entry.relatedId ? "Reference" : "Operation"} {reference}
            </span>
          )
        )}
      </div>
      <div className={`${styles.transactionMeta} ${styles.transactionMobile}`}>
        <TransactionType entry={entry} /> · Recorded
        <br />
        <TransactionTime createdAt={entry.createdAt} />
      </div>
    </div>
  );
}

function TransactionAmount({ entry }: { entry: CreditTransaction }) {
  const reserve = entry.type === CREDIT_TRANSACTION_TYPE.RESERVE;
  const release = entry.type === CREDIT_TRANSACTION_TYPE.RELEASE;
  const amount =
    reserve || entry.type === CREDIT_TRANSACTION_TYPE.CHARGE
      ? -entry.amount
      : release
        ? entry.amount
        : entry.availableDelta;
  const text = `${amount < 0 ? "−" : amount > 0 ? "+" : ""}${Math.abs(amount).toLocaleString()}`;
  const positive =
    entry.type === CREDIT_TRANSACTION_TYPE.GRANT ||
    entry.type === CREDIT_TRANSACTION_TYPE.REFUND;
  return (
    <>
      <span
        className={`font-semibold ${reserve ? styles.held : positive ? styles.positive : ""}`}
      >
        {text}
      </span>
      {reserve && <p className={styles.transactionMeta}>Held</p>}
      {release && <p className={styles.transactionMeta}>Unlocked</p>}
    </>
  );
}

export const creditHistoryColumns: AppTableColumn<CreditTransaction>[] = [
  {
    id: "transaction",
    label: "Transaction",
    className: styles.transactionDetails,
    cell: (entry) => <TransactionDescription entry={entry} />,
  },
  {
    id: "type",
    label: "Type",
    className: styles.transactionType,
    cell: (entry) => (
      <>
        <TransactionType entry={entry} />
        <p className={styles.transactionMeta}>Recorded</p>
      </>
    ),
  },
  {
    id: "date",
    label: "Date and time",
    className: styles.transactionDate,
    cell: (entry) => <TransactionTime createdAt={entry.createdAt} />,
  },
  {
    id: "credits",
    label: "Credits",
    align: "right",
    className: styles.transactionAmount,
    cell: (entry) => <TransactionAmount entry={entry} />,
  },
];
