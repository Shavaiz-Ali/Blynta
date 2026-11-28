"use client";

import { AppButton, AppDialog, InsufficientCredits } from "@blynta/ui";
import { Film, Scissors } from "lucide-react";
import type { CreditEstimate } from "@blynta/types";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";

type ReviewEstimate = Pick<
  CreditEstimate,
  | "totalCredits"
  | "sourceSeconds"
  | "maxOutputSeconds"
  | "sourceCredits"
  | "renderCredits"
  | "reservedCredits"
  | "canProceed"
  | "clipTargetMax"
>;

function duration(seconds?: number) {
  if (seconds === undefined) return "Unavailable";
  const wholeSeconds = Math.ceil(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return remainder ? `${minutes}m ${remainder}s` : `${minutes} min`;
}

export function GenerationConfirmation({
  estimate,
  available,
  busy,
  checking,
  enabled,
  error,
  mode = "short",
  summary,
  returnFocus,
  onCancel,
  onApprove,
}: {
  estimate?: ReviewEstimate;
  available: number;
  busy: boolean;
  checking: boolean;
  enabled: boolean;
  error?: string;
  mode?: "short" | "analysis" | "export";
  summary?: ReactNode;
  returnFocus?: () => HTMLElement | null;
  onCancel: () => void;
  onApprove: () => void;
}) {
  const insufficient = !!estimate && estimate.totalCredits > available;
  const target = estimate?.clipTargetMax
    ? String(estimate.clipTargetMax)
    : undefined;
  const title = {
    short: "Ready to create your clips?",
    analysis: "Review analysis estimate",
    export: "Review export estimate",
  }[mode];
  const body = estimate && (
    <div className="space-y-4">
      {summary}
      <div className="rounded-xl border border-border bg-muted/20 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Maximum credits reserved
            </p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight tabular-nums">
              {estimate.totalCredits}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                credits
              </span>
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Available balance: <span className="tabular-nums">{available}</span>{" "}
            credits
          </p>
        </div>
        <dl className="mt-4 space-y-3 text-sm">
          {mode !== "export" && (
            <div className="flex items-start justify-between gap-3">
              <dt className="flex min-w-0 gap-2 text-muted-foreground">
                <Film className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Source video · {duration(estimate.sourceSeconds)}</span>
              </dt>
              <dd className="shrink-0 font-medium tabular-nums">
                {estimate.sourceCredits} credits
              </dd>
            </div>
          )}
          {mode !== "analysis" && (
            <div className="flex items-start justify-between gap-3">
              <dt className="flex min-w-0 gap-2 text-muted-foreground">
                <Scissors
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {mode === "short"
                    ? "Generated clips · up to "
                    : "MP4 export · "}
                  {duration(estimate.maxOutputSeconds)}
                  {mode === "short" && " total"}
                </span>
              </dt>
              <dd className="shrink-0 font-medium tabular-nums">
                {estimate.renderCredits} credits
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">
          Remaining spendable credits after reservation:{" "}
          <strong className="tabular-nums text-foreground">
            {Math.max(0, available - estimate.totalCredits)}
          </strong>
        </p>
        {estimate.reservedCredits !== undefined &&
          estimate.reservedCredits > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {estimate.reservedCredits} credits are held for other work.
            </p>
          )}
      </div>
      {mode === "short" && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Blynta selects the best moments
          {target
            ? `, creating up to ${target} strong clips based on the content and your selected style`
            : ""}
          .
        </p>
      )}
      <p className="text-sm leading-relaxed text-muted-foreground">
        You approve a maximum reservation of{" "}
        <strong className="font-medium text-foreground">
          {estimate.totalCredits} credits
        </strong>
        . Your final charge may be lower, and unused credits are returned.
      </p>
      {error && (
        <p role="alert" className="text-sm text-warning">
          {error}
        </p>
      )}
      {insufficient && (
        <InsufficientCredits
          required={estimate.totalCredits}
          available={available}
          billingUrl="/billing"
          billingLabel="View plans & upgrade"
        />
      )}
      {!insufficient && estimate.canProceed === false && enabled && (
        <p role="alert" className="text-sm text-destructive">
          Processing is unavailable. Check Billing &amp; Plan for payment
          credits owed.
        </p>
      )}
    </div>
  );
  const approve = (
    <AppButton
      type="button"
      className="min-h-10"
      isLoading={busy}
      disabled={
        busy ||
        !estimate ||
        !enabled ||
        insufficient ||
        estimate.canProceed === false
      }
      onClick={onApprove}
      data-agent-confirm="Approve the credit reservation and start processing"
    >
      {checking ? (
        "Checking estimate…"
      ) : busy ? (
        "Starting…"
      ) : (
        <>
          <span>
            {
              {
                short: "Generate clips",
                analysis: "Analyze video",
                export: "Export MP4",
              }[mode]
            }
          </span>
          <span className="text-xs font-normal">
            {" "}
            · Up to {estimate?.totalCredits} credits
          </span>
        </>
      )}
    </AppButton>
  );
  const description = "Review the credits reserved for this task.";
  if (mode === "export") {
    return (
      <Dialog
        open={!!estimate}
        dismissible={!busy}
        onOpenChange={(open, details) => {
          if (busy) details.cancel();
          else if (!open) onCancel();
        }}
      >
        <DialogBackdrop className="fixed inset-0 z-50 bg-black/50" />
        <DialogContent
          initialFocus="content"
          finalFocus={returnFocus}
          className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)_auto] rounded-xl border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="border-b px-5 py-4">
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              {description}
            </DialogDescription>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 py-4">
            {body}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t px-5 py-4">
            <DialogClose
              disabled={busy}
              render={<AppButton type="button" variant="outline" />}
            >
              Cancel
            </DialogClose>
            {approve}
          </div>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <AppDialog
      open={!!estimate}
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
      title={title}
      description={description}
      size="lg"
      contentClassName="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-[640px]"
      titleClassName="pr-8 leading-tight"
      descriptionClassName="mt-0"
      bodyClassName="min-h-0 overflow-y-auto py-5"
      dismissible={!busy}
      showCloseButton={!busy}
      finalFocus={returnFocus}
      footer={
        <>
          <AppButton
            variant="outline"
            className="h-10"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </AppButton>
          {approve}
        </>
      }
    >
      {body}
    </AppDialog>
  );
}
