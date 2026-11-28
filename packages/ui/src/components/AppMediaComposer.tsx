import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export function AppMediaComposer({
  children,
  settings,
  className,
  fieldsClassName,
  settingsClassName,
}: {
  children: ReactNode;
  settings?: ReactNode;
  className?: string;
  fieldsClassName?: string;
  settingsClassName?: string;
}) {
  return (
    <div
      className={cn(
        "@container/composer min-w-0 rounded-2xl border border-border bg-card",
        className,
      )}
    >
      <div
        className={cn(
          "grid min-w-0 items-start",
          fieldsClassName ??
            "gap-2.5 p-4 @min-[40rem]/composer:grid-cols-[minmax(0,1fr)_9rem_auto] @min-[40rem]/composer:p-5",
        )}
      >
        {children}
      </div>
      {settings && (
        <div
          className={cn(
            "min-w-0 border-t border-border",
            settingsClassName ?? "px-4 py-3.5 @min-[40rem]/composer:px-5",
          )}
        >
          {settings}
        </div>
      )}
    </div>
  );
}
