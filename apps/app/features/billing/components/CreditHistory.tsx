"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AppButton,
  AppInput,
  AppListEmptyState,
  AppPopover,
  AppSelect,
  AppTable,
} from "@blynta/ui";
import { CalendarDays, ChevronDown, Search, Wallet } from "lucide-react";
import type { CreditHistoryFilters } from "@blynta/types";
import { useCreditHistory } from "../queries";
import {
  CREDIT_PRODUCT_OPTIONS,
  CREDIT_TYPE_OPTIONS,
  CREDIT_STATUS_OPTIONS,
  CREDIT_HISTORY_PAGE_SIZE,
} from "../constants";
import { creditHistoryColumns } from "./CreditHistoryItem";
import { PricingError } from "./PricingSummary";
import styles from "./Pricing.module.css";

const emptyDates = { start: "", end: "" };
const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function localMidnight(date: string) {
  return new Date(`${date}T00:00:00`);
}

function dateParameters({ start, end }: typeof emptyDates) {
  const from = start ? localMidnight(start).toISOString() : undefined;
  const last = end ? localMidnight(end) : undefined;
  if (last) last.setDate(last.getDate() + 1);
  return { from, before: last?.toISOString() };
}

function DateRangeFilter({
  dates,
  onChange,
}: {
  dates: typeof emptyDates;
  onChange: (dates: typeof emptyDates) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(dates);
  const start = dates.start && dateLabel.format(localMidnight(dates.start));
  const end = dates.end && dateLabel.format(localMidnight(dates.end));
  const label =
    start && end
      ? `${start} – ${end}`
      : start
        ? `From ${start}`
        : end
          ? `Through ${end}`
          : "All dates";

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.start && draft.end && draft.end < draft.start) return;
    onChange(draft);
    setOpen(false);
  }

  return (
    <AppPopover
      aria-label="Transaction date range"
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(dates);
        setOpen(next);
      }}
      trigger={
        <AppButton
          variant="outline"
          aria-label={`Date range, ${label}`}
          className="workspace-glass-control h-11 w-full [&>span]:w-full"
          contentClassName="w-full min-w-0 justify-between"
          icon={<CalendarDays aria-hidden="true" className="size-4" />}
        >
          <span className="truncate">{label}</span>
          <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" />
        </AppButton>
      }
    >
      <form
        onSubmit={apply}
        className="grid w-[min(18rem,calc(100vw-2rem))] gap-3 p-4"
      >
        <AppInput
          type="date"
          label="Start date"
          value={draft.start}
          max={draft.end || undefined}
          onChange={(event) =>
            setDraft({ ...draft, start: event.target.value })
          }
        />
        <AppInput
          type="date"
          label="End date"
          value={draft.end}
          min={draft.start || undefined}
          onChange={(event) => setDraft({ ...draft, end: event.target.value })}
        />
        <div className="flex justify-between gap-2">
          <AppButton
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange(emptyDates);
              setOpen(false);
            }}
          >
            Clear dates
          </AppButton>
          <AppButton type="submit" size="sm">
            Apply dates
          </AppButton>
        </div>
      </form>
    </AppPopover>
  );
}

export function CreditHistory() {
  const [page, setPage] = useState(1);
  const [product, setProduct] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState<CreditHistoryFilters["status"]>();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [dates, setDates] = useState(emptyDates);
  useEffect(() => {
    const value = search.trim();
    if (value === appliedSearch) return;
    const timer = setTimeout(() => {
      setAppliedSearch(value);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [appliedSearch, search]);

  const history = useCreditHistory(page, product, type, {
    search: appliedSearch || undefined,
    status,
    ...dateParameters(dates),
  });
  const rows = history.data?.rows ?? [];
  const filtered = Boolean(
    product || type || status || search || dates.start || dates.end,
  );
  const busy = history.isFetching || history.isPending;

  useEffect(() => {
    if (!history.data || history.isFetching) return;
    const lastPage = Math.max(1, history.data.totalPages);
    if (page > lastPage) queueMicrotask(() => setPage(lastPage));
  }, [history.data, history.isFetching, page]);

  function updateFilter<T>(current: T, next: T, setter: (value: T) => void) {
    if (next === current) return;
    setter(next);
    setPage(1);
  }

  function reset() {
    setProduct("");
    setType("");
    setStatus(undefined);
    setSearch("");
    setAppliedSearch("");
    setDates(emptyDates);
    setPage(1);
  }

  return (
    <section aria-labelledby="credit-history" className={styles.section}>
      <h2 id="credit-history">Transaction History</h2>
      <div className={styles.historyFilters}>
        <AppInput
          type="search"
          aria-label="Search transactions"
          placeholder="Search descriptions or IDs"
          className="workspace-glass-control h-11"
          prefixIcon={<Search className="size-4" aria-hidden="true" />}
          maxLength={120}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <AppSelect
          aria-label="Filter by transaction type"
          value={type || "all"}
          className="workspace-glass-control h-11"
          options={CREDIT_TYPE_OPTIONS}
          onValueChange={(value) =>
            updateFilter(type, value === "all" ? "" : value, setType)
          }
        />
        <AppSelect
          aria-label="Filter by transaction status"
          value={status ?? "all"}
          className="workspace-glass-control h-11"
          options={CREDIT_STATUS_OPTIONS}
          onValueChange={(value) =>
            updateFilter(
              status,
              value === "recorded" || value === "refunded" ? value : undefined,
              setStatus,
            )
          }
        />
        <DateRangeFilter
          dates={dates}
          onChange={(next) => {
            if (next.start !== dates.start || next.end !== dates.end) {
              setDates(next);
              setPage(1);
            }
          }}
        />
        <AppSelect
          aria-label="Filter by product"
          value={product || "all"}
          className="workspace-glass-control h-11"
          options={CREDIT_PRODUCT_OPTIONS}
          onValueChange={(value) =>
            updateFilter(product, value === "all" ? "" : value, setProduct)
          }
        />
        {filtered && (
          <AppButton
            variant="ghost"
            size="sm"
            className="w-fit"
            onClick={reset}
          >
            Clear filters
          </AppButton>
        )}
      </div>
      <AppTable
        label="Credit transactions"
        scrollLabel="Transaction history columns"
        tableClassName="min-w-[56rem]"
        skeletonRows={8}
        density="compact"
        data={history.isPlaceholderData ? [] : rows}
        getRowKey={(entry) => entry._id}
        columns={creditHistoryColumns}
        isLoading={history.isPending || history.isPlaceholderData}
        loadingLabel="Loading credit history"
        isFetching={history.isFetching}
        errorState={
          history.isError || history.error ? (
            <PricingError onRetry={() => void history.refetch()}>
              Could not load credit history.
            </PricingError>
          ) : undefined
        }
        emptyState={
          <AppListEmptyState
            icon={<Wallet className="size-6 text-muted-foreground" />}
            title={
              filtered ? "No matching transactions" : "No transactions yet"
            }
            description={
              filtered
                ? "Try adjusting your search or filters."
                : "Your credit transactions will appear here once you start using Blynta."
            }
          />
        }
        pagination={
          history.data?.total
            ? {
                page,
                totalPages: history.data.totalPages,
                total: history.data.total,
                pageSize: CREDIT_HISTORY_PAGE_SIZE,
                visibleCount: history.isPlaceholderData
                  ? undefined
                  : rows.length,
                itemLabel: "transactions",
                disabled: busy || history.isError || Boolean(history.error),
                onPageChange: setPage,
              }
            : undefined
        }
      />
    </section>
  );
}
