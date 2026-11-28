"use client";
import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { AppButton } from "./AppButton";
import { cn } from "../lib/utils";

export function AppQueryState({
  title,
  description,
  onRetry,
  retrying,
  children,
  className,
  appearance = "default",
  icon,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
  retrying?: boolean;
  children?: ReactNode;
  className?: string;
  appearance?: "default" | "centered";
  icon?: ReactNode;
}) {
  const centered = appearance === "centered";
  return (
    <section
      role={centered ? undefined : onRetry ? "alert" : "status"}
      className={cn(
        "min-w-0 rounded-lg border border-border bg-card p-5 sm:p-6",
        centered && "bg-transparent px-4 py-10 text-center sm:py-12",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-start gap-3",
          centered && "flex-col items-center",
        )}
      >
        <span
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-muted-foreground"
        >
          {icon ?? <AlertCircle className="size-5" />}
        </span>
        <div className="min-w-0 space-y-2">
          <div className="space-y-2" role={centered ? "status" : undefined}>
            <h2 className="text-base font-semibold">{title}</h2>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          </div>
          {(onRetry || children) && (
            <div
              className={cn(
                "flex flex-wrap items-center gap-2 pt-2",
                centered && "justify-center pt-1",
              )}
            >
              {onRetry && (
                <AppButton
                  variant="outline"
                  size="sm"
                  onClick={onRetry}
                  isLoading={retrying}
                >
                  Try again
                </AppButton>
              )}
              {children}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
