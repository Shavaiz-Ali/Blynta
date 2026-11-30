"use client";

import { Fragment, type Key, type ReactNode, type Ref } from "react";
import { ArrowUpDown, List } from "lucide-react";
import { AppListSkeleton } from "./AppListSkeleton";
import { AppListEmptyState } from "./AppListEmptyState";
import {
  AppTablePagination,
  type AppTablePaginationProps,
} from "./AppTablePagination";
import { appTableSurfaceClassName } from "./list-presentation";
import { cn } from "../lib/utils";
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
    tableClassName?: string;
    scrollLabel?: string;
    skeletonRows?: number;
  };

const alignment = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export function AppTable<T>({
  data,
  getRowKey,
  renderRow,
  columns,
  sort,
  onSort,
  density = "regular",
  label,
  isLoading,
  isFetching,
  disabled,
  loadingLabel = "Loading records",
  loadingState,
  errorState,
  emptyState = (
    <AppListEmptyState
      icon={<List className="size-6 text-muted-foreground" />}
      title="No records"
      description="There are no records to display."
    />
  ),
  pagination,
  footer,
  contentRef,
  tableClassName,
  scrollLabel,
  skeletonRows = 3,
}: AppTableProps<T>) {
  const loading = Boolean(isLoading && data.length === 0);
  if ((!columns && isLoading) || (loading && loadingState)) {
    return loadingState ?? <AppListSkeleton label={loadingLabel} />;
  }
  const emptyError = !loading && data.length === 0 && errorState;
  const cellSpacing = density === "compact" ? "py-2" : "py-3";
  return (
    <div
      ref={contentRef}
      className="min-w-0"
      role={columns ? undefined : "region"}
      aria-label={columns ? undefined : label}
      aria-busy={!columns && isFetching ? true : undefined}
      inert={disabled || undefined}
    >
      {!!data.length && errorState}
      <div className={appTableSurfaceClassName}>
        {emptyError ? (
          <div className="p-3 sm:p-4">{errorState}</div>
        ) : !loading && !data.length ? (
          emptyState
        ) : columns ? (
          <Table
            bare
            scrollLabel={scrollLabel}
            aria-label={label}
            aria-busy={loading || isFetching || undefined}
            className={cn("table-fixed", tableClassName)}
          >
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead
                    key={column.id}
                    scope="col"
                    aria-sort={
                      sort?.column === column.id ? sort.direction : undefined
                    }
                    className={cn(
                      alignment[column.align ?? "left"],
                      column.className,
                    )}
                  >
                    {column.sortable && onSort ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() =>
                          onSort({
                            column: column.id,
                            direction:
                              sort?.column === column.id &&
                              sort.direction === "ascending"
                                ? "descending"
                                : "ascending",
                          })
                        }
                      >
                        {column.label}
                        <ArrowUpDown className="size-3" aria-hidden="true" />
                      </button>
                    ) : (
                      column.label
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading
                ? Array.from({ length: skeletonRows }, (_, row) => (
                    <TableRow key={row} aria-hidden="true">
                      {columns.map((column) => (
                        <TableCell
                          key={column.id}
                          className={cn(cellSpacing, column.className)}
                        >
                          {column.skeleton ?? (
                            <Skeleton className="h-4 w-3/4" />
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : data.map((row) => (
                    <TableRow key={getRowKey(row)}>
                      {columns.map((column) => (
                        <TableCell
                          key={column.id}
                          className={cn(
                            cellSpacing,
                            alignment[column.align ?? "left"],
                            column.className,
                          )}
                        >
                          {column.cell(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        ) : (
          <div className="divide-y divide-[var(--glass-edge,var(--border))]">
            {data.map((row) => (
              <Fragment key={getRowKey(row)}>{renderRow?.(row)}</Fragment>
            ))}
          </div>
        )}
        {loading && (
          <span role="status" className="sr-only">
            {loadingLabel}
          </span>
        )}
        {footer}
        {pagination && (
          <div className="border-t border-[var(--glass-edge,var(--border))] px-3 py-3 sm:px-4">
            <AppTablePagination
              {...pagination}
              disabled={disabled || pagination.disabled}
            />
          </div>
        )}
      </div>
    </div>
  );
}
