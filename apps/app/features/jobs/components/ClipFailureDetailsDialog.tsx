"use client";

import { AppDialog } from "@blynta/ui";

export function ClipFailureDetailsDialog({
  open,
  onOpenChange,
  index,
  title,
  fields,
  available,
  pending,
  onRetry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  index: number;
  title: string;
  fields: string[][];
  available: boolean;
  pending: boolean;
  onRetry: () => Promise<void>;
}) {
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={available ? "Retry clip processing?" : "Clip processing failed"}
      description={`Clip ${String(index + 1).padStart(2, "0")} · ${title}`}
      contentClassName="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      pending={pending}
      confirmation={
        available
          ? {
              variant: "retry",
              label: "Retry clip",
              onConfirm: onRetry,
              closeOnSuccess: false,
            }
          : undefined
      }
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 text-sm">
        {fields.map(([label, value]) => (
          <div
            key={label}
            className={`min-w-0 space-y-1.5 ${label === "Attempt" || label === "Retry availability" ? "" : "sm:col-span-2"}`}
          >
            <dt className="text-xs font-medium text-muted-foreground">
              {label}
            </dt>
            <dd
              className="break-words leading-relaxed text-foreground/90 [overflow-wrap:anywhere]"
              suppressHydrationWarning={label === "Failed at"}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </AppDialog>
  );
}
