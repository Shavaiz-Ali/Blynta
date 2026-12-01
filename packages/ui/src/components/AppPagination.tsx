"use client";

import { AppSelect } from "./AppSelect";
import {
  Pagination,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationList,
  PaginationNext,
  PaginationPrevious,
} from "@ui-sdk/react/pagination";
import { ChevronLeft, ChevronRight } from "lucide-react";

const control =
  "inline-flex size-9 items-center justify-center rounded-lg border border-[var(--glass-edge,var(--border))] bg-[var(--glass-control-fill,var(--muted))] text-sm font-medium text-foreground hover:not-aria-[current=page]:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-disabled:cursor-default aria-disabled:opacity-45 aria-[current=page]:border-transparent aria-[current=page]:bg-[var(--workspace-action,var(--primary))] aria-[current=page]:font-bold aria-[current=page]:text-[var(--workspace-action-ink,var(--primary-foreground))]";

export function AppPagination({
  page,
  totalPages,
  hasNext,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange,
  disabled = false,
  itemLabel = "records",
  visibleCount,
}: {
  page: number;
  totalPages?: number;
  hasNext?: boolean;
  total?: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  disabled?: boolean;
  variant?: "default" | "activity";
  itemLabel?: string;
  visibleCount?: number;
}) {
  const knownPages =
    totalPages ??
    (total !== undefined && pageSize ? Math.ceil(total / pageSize) : undefined);
  const pages = Math.max(1, knownPages ?? (hasNext ? page + 1 : page));
  const current = Math.min(Math.max(1, page), pages);
  const offset = pageSize ? (current - 1) * pageSize : 0;
  const end = Math.min(offset + (visibleCount ?? pageSize ?? 0), total ?? 0);
  const range =
    total !== undefined && pageSize
      ? end > offset
        ? `Showing ${(offset + 1).toLocaleString()}–${end.toLocaleString()} of ${total.toLocaleString()} ${itemLabel}`
        : `Showing 0 of ${total.toLocaleString()} ${itemLabel}`
      : total !== undefined
        ? `${total.toLocaleString()} ${itemLabel}`
        : undefined;
  return (
    <Pagination
      aria-label="Pagination"
      page={current}
      pageCount={pages}
      disabled={disabled}
      onPageChange={onPageChange}
      className="flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm"
    >
      {range && (
        <p className="text-muted-foreground" aria-live="polite">
          {range}
        </p>
      )}
      <div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        {onPageSizeChange && (
          <AppSelect
            aria-label="Rows per page"
            size="sm"
            wrapperClassName="w-20"
            value={String(pageSize)}
            disabled={disabled}
            onValueChange={(value) => onPageSizeChange(Number(value))}
            options={[10, 25, 50, 100].map((size) => ({
              value: String(size),
              label: String(size),
            }))}
          />
        )}
        <PaginationList className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
          {({ items }) => (
            <>
              <PaginationItem>
                <PaginationPrevious
                  aria-label="Previous page"
                  className={control}
                >
                  <ChevronLeft
                    className="size-4 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </PaginationPrevious>
              </PaginationItem>
              {knownPages === undefined ? (
                <PaginationItem
                  className="px-1.5 tabular-nums"
                  aria-current="page"
                >
                  Page {current}
                </PaginationItem>
              ) : (
                items.map((item) => (
                  <PaginationItem key={item}>
                    {typeof item === "number" ? (
                      <PaginationLink
                        page={item}
                        aria-label={`Page ${item}`}
                        className={control}
                      />
                    ) : (
                      <PaginationEllipsis className="inline-flex h-9 w-5 items-center justify-center text-muted-foreground" />
                    )}
                  </PaginationItem>
                ))
              )}
              <PaginationItem>
                <PaginationNext aria-label="Next page" className={control}>
                  <ChevronRight
                    className="size-4 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </PaginationNext>
              </PaginationItem>
            </>
          )}
        </PaginationList>
      </div>
    </Pagination>
  );
}
