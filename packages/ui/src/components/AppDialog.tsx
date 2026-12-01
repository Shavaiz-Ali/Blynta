"use client";

import * as React from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../primitives/dialog";
import { cn } from "../lib/utils";
import {
  ArrowLeftRight,
  CircleStop,
  HelpCircle,
  LogOut,
  RefreshCw,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "../primitives/button";
import { AppButton } from "./AppButton";
import { toast } from "sonner";

const confirmationIcons = {
  destructive: Trash2,
  logout: LogOut,
  stop: CircleStop,
  retry: RefreshCw,
  replace: ArrowLeftRight,
  discard: TriangleAlert,
  general: HelpCircle,
};

export interface AppDialogConfirmation {
  variant?: keyof typeof confirmationIcons;
  label: string;
  cancelLabel?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  onConfirm: () => void | Promise<unknown>;
  closeOnSuccess?: boolean;
  errorMessage?: string;
}

export interface AppDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  showCloseButton?: boolean;
  titleClassName?: string;
  contentClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  descriptionClassName?: string;
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  pending?: boolean;
  /** Allow the close button and Escape to dismiss the dialog. Defaults to true. */
  dismissible?: boolean;
  finalFocus?: React.ComponentProps<typeof DialogContent>["finalFocus"];
  initialFocus?: React.ComponentProps<typeof DialogContent>["initialFocus"];
  confirmation?: AppDialogConfirmation;
  actionVariant?: AppDialogConfirmation["variant"];
}

const sizeMap = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
};

function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  showCloseButton = true,
  titleClassName,
  contentClassName,
  bodyClassName,
  footerClassName,
  descriptionClassName,
  size = "md",
  dismissible = true,
  pending = false,
  finalFocus,
  initialFocus,
  confirmation,
  actionVariant,
}: AppDialogProps) {
  const [submitting, setSubmitting] = React.useState(false);
  const submitLock = React.useRef(false);
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  const busy = pending || submitting;
  const isAction = Boolean(confirmation || actionVariant);
  const variant = confirmation?.variant ?? actionVariant ?? "general";
  const Icon = confirmationIcons[variant];
  const contextualIcon = confirmation?.icon ?? <Icon aria-hidden="true" />;
  const hasBody =
    !confirmation ||
    React.Children.toArray(children).some((child) => child !== "");

  async function confirm() {
    if (!confirmation || confirmation.disabled || busy || submitLock.current)
      return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      await confirmation.onConfirm();
      if (confirmation.closeOnSuccess !== false) onOpenChange(false);
    } catch (error) {
      toast.error(
        confirmation.errorMessage ?? "Could not complete this action.",
        {
          description: error instanceof Error ? error.message : undefined,
        },
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      disablePointerDismissal={isAction || !dismissible || busy}
      onOpenChange={(next, details) => {
        if (!next && (!dismissible || busy || submitLock.current)) {
          details.cancel();
          return;
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        finalFocus={finalFocus}
        initialFocus={initialFocus ?? (confirmation ? cancelRef : undefined)}
        {...(isAction ? { role: "alertdialog" } : {})}
        aria-busy={busy || undefined}
        data-feedback-dialog={isAction ? variant : undefined}
        overlayClassName={isAction ? "blynta-action-backdrop" : undefined}
        className={cn(
          "flex flex-col gap-0 rounded-xl p-0",
          isAction ? "overflow-y-auto" : "overflow-hidden",
          confirmation ? "sm:max-w-[31rem]" : sizeMap[size],
          contentClassName,
        )}
        showCloseButton={false}
      >
        {(title || description) && (
          <DialogHeader
            className={cn(
              "relative px-6 pt-6 pb-0",
              isAction && "shrink-0 blynta-action-header",
            )}
          >
            {isAction && (
              <span className="blynta-feedback-icon" aria-hidden="true">
                {contextualIcon}
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <DialogTitle
                  className={cn(
                    "font-serif text-xl font-semibold leading-none tracking-tight",
                    titleClassName,
                  )}
                >
                  {title}
                </DialogTitle>
              )}
              {description && (
                <DialogDescription
                  className={cn(
                    "mt-2 text-sm text-muted-foreground",
                    descriptionClassName,
                  )}
                >
                  {description}
                </DialogDescription>
              )}
            </div>
            {showCloseButton && dismissible && !busy && (
              <DialogClose
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-3 top-3 size-8 rounded-lg text-muted-foreground"
                  />
                }
                aria-label="Close"
              >
                <X className="size-4" aria-hidden="true" />
              </DialogClose>
            )}
          </DialogHeader>
        )}
        {hasBody && (
          <div
            className={cn(
              "min-h-0 overflow-y-auto px-6 py-6",
              bodyClassName,
            )}
          >
            {children}
          </div>
        )}
        {(confirmation || footer) && (
          <div
            className={cn(
              "flex flex-col-reverse sm:flex-row gap-2 px-6 pb-6 pt-0 sm:justify-end",
              isAction && "shrink-0 blynta-action-footer",
              footerClassName,
            )}
          >
            {confirmation ? (
              <>
                <DialogClose
                  render={
                    <AppButton
                      ref={cancelRef}
                      variant="outline"
                      disabled={busy}
                    />
                  }
                >
                  {confirmation.cancelLabel ?? "Cancel"}
                </DialogClose>
                <AppButton
                  className="blynta-feedback-primary"
                  icon={contextualIcon}
                  disabled={confirmation.disabled || busy}
                  focusableWhenDisabled={busy}
                  isLoading={busy}
                  data-agent-confirm={
                    variant === "destructive" || variant === "discard"
                      ? confirmation.label
                      : undefined
                  }
                  onClick={() => void confirm()}
                >
                  {confirmation.label}
                </AppButton>
              </>
            ) : (
              footer
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export { AppDialog };
