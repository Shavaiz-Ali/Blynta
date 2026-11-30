"use client";

import { Skeleton } from "../primitives/skeleton";
import {
  appTableSurfaceClassName,
  recordListClasses,
} from "./list-presentation";
import { cn } from "../lib/utils";

export function AppListSkeleton({
  label = "Loading activity",
}: { label?: string } = {}) {
  return (
    <div className="space-y-4" role="status" aria-label={label}>
      <div
        aria-hidden="true"
        className={cn(appTableSurfaceClassName, "divide-y divide-border/40")}
      >
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className={cn(
              recordListClasses.rowPadding,
              "flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4",
            )}
          >
            <div className="flex items-start gap-3.5 flex-1 min-w-0">
              <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-4 w-40 max-w-full rounded-md" />
                  <Skeleton className="h-4 w-14 rounded-full" />
                  <Skeleton className="h-4 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-64 max-w-full rounded-md" />
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
              <Skeleton className="h-4 w-16 rounded-md" />
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
