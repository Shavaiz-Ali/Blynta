"use client";

import { Fragment, type Key, type ReactNode, type Ref } from "react";
import { AppCard } from "./AppCard";
import { AppListSkeleton } from "./AppListSkeleton";
import { AppListEmptyState } from "./AppListEmptyState";
import {
  AppTablePagination,
  type AppTablePaginationProps,
} from "./AppTablePagination";
import { recordListClasses } from "./list-presentation";
import { cn } from "../lib/utils";
import { List, ArrowUpDown } from "lucide-react";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "../primitives/table";
import { Skeleton } from "../primitives/skeleton";

export interface AppTableColumn<T> {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  sortable?: boolean;
  skeleton?: ReactNode;
}
export interface AppTableSort {
  column: string;
  direction: "ascending" | "descending";
}

interface CommonTableProps<T> {
  data: readonly T[];
  getRowKey: (row: T) => Key;
  label: string;
  isLoading?: boolean;
  isFetching?: boolean;
  disabled?: boolean;
  loadingLabel?: string;
  loadingState?: ReactNode;
  errorState?: ReactNode;
  emptyState?: ReactNode;
  pagination?: AppTablePaginationProps;
  footer?: ReactNode;
  contentRef?: Ref<HTMLDivElement>;
}

export type AppTableProps<T> = CommonTableProps<T> &
  (
    | { renderRow: (row: T) => ReactNode; columns?: undefined }
    | { columns: readonly AppTableColumn<T>[]; renderRow?: undefined }
  ) & {
    density?: "compact" | "regular";
    appearance?: "default" | "surface";
    sort?: AppTableSort;
    onSort?: (sort: AppTableSort) => void;
  };
export function AppTable<T>({
  data,
  getRowKey,
  renderRow,
  columns,
  sort,
  onSort,
  density = "regular",
  appearance = "default",
  label,
  isLoading,
  isFetching,
  disabled,
  loadingLabel = "Loading records",
  loadingState,
  errorState,
  emptyState = (
    <AppListEmptyState
      icon={<List className="h-6 w-6 text-muted-foreground" />}
      title="No records"
      description="There are no records to display."
    />
  ),
  pagination,
  footer,
  contentRef,
}: AppTableProps<T>) {
  if (columns) {
    const loading = !!isLoading && !data.length;
    const surface = appearance === "surface";
    const cellSpacing = cn(
      "px-3",
      surface && "sm:px-4",
      density === "compact" ? "py-2" : "py-3",
    );
    return (
      <div ref={contentRef} inert={disabled || undefined}>
        {(!surface || data.length > 0) && errorState}
        {surface && !loading && !data.length && errorState ? (
          errorState
        ) : (
          <Table
            aria-label={label}
            aria-busy={loading || isFetching || undefined}
            className="table-fixed"
            containerClassName={
              surface ? "rounded-lg border border-border bg-card" : undefined
            }
          >
            <TableHeader className={surface ? "bg-muted/45" : undefined}>
              <TableRow
                className={surface ? "hover:bg-transparent" : undefined}
              >
                {columns.map((col) => (
                  <TableHead
                    key={col.id}
                    scope="col"
                    aria-sort={
                      sort?.column === col.id ? sort.direction : undefined
                    }
                    className={cn(
                      "h-9 px-3 text-xs text-muted-foreground",
                      surface && "h-10 sm:px-4",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      col.className,
                    )}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1"
                        onClick={() =>
                          onSort({
                            column: col.id,
                            direction:
                              sort?.column === col.id &&
                              sort.direction === "ascending"
                                ? "descending"
                                : "ascending",
                          })
                        }
                      >
                        {col.label}
                        <ArrowUpDown className="size-3" aria-hidden="true" />
                      </button>
                    ) : (
                      col.label
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading
                ? Array.from({ length: 3 }, (_, row) => (
                    <TableRow key={row} aria-hidden="true">
                      {columns.map((col) => (
                        <TableCell
                          className={cn(
                            surface ? cellSpacing : "px-3 py-4",
                            col.className,
                          )}
                          key={col.id}
                        >
                          {col.skeleton ?? <Skeleton className="h-4 w-3/4" />}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : data.map((row) => (
                    <TableRow
                      key={getRowKey(row)}
                      className={surface ? "hover:bg-muted/25" : undefined}
                    >
                      {columns.map((col) => (
                        <TableCell
                          key={col.id}
                          className={cn(
                            surface
                              ? cellSpacing
                              : cn(
                                  "px-3",
                                  density === "compact" ? "py-2" : "py-3.5",
                                ),
                            "whitespace-normal",
                            col.align === "right" && "text-right",
                            col.align === "center" && "text-center",
                            col.className,
                          )}
                        >
                          {col.cell(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
              {!loading && !data.length && (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="p-5 text-sm whitespace-normal text-muted-foreground"
                  >
                    {emptyState}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
        {loading && (
          <span role="status" className="sr-only">
            {loadingLabel}
          </span>
        )}
        {footer}
        {pagination && (
          <AppTablePagination
            {...pagination}
            disabled={disabled || pagination.disabled}
          />
        )}
      </div>
    );
  }
  if (isLoading)
    return loadingState ?? <AppListSkeleton label={loadingLabel} />;
  if (errorState && !data.length) return errorState;
  return (
    <div
      className="space-y-4"
      ref={contentRef}
      role="region"
      aria-label={label}
      aria-busy={isFetching || undefined}
      inert={disabled || undefined}
    >
      {errorState}
      <AppCard
        useDefaultClasses={false}
        className={cn(recordListClasses.container, isFetching && "opacity-60")}
        contentClassName="p-0 divide-y divide-border/30 w-full"
      >
        {data.length === 0
          ? emptyState
          : data.map((row) => (
              <Fragment key={getRowKey(row)}>{renderRow(row)}</Fragment>
            ))}
      </AppCard>
      {footer}
      {pagination && (
        <AppTablePagination
          {...pagination}
          disabled={disabled || pagination.disabled}
        />
      )}
    </div>
  );
}
