"use client";
import { AppSelect, AppButton, AppSpinner, AppSkeleton } from "@blynta/ui";
import type { ReactNode } from "react";
import type { AvailableEditingModels } from "./models";
export function modelSelectionError(
  data: AvailableEditingModels | undefined,
  selected: string,
) {
  if (!data) return "Model availability could not be verified.";
  if (selected !== "auto") {
    if (!data.selectionAllowed)
      return "Your current plan uses Auto. Choose Auto to continue.";
    if (!data.models.some((m) => m.id === selected && m.selectable))
      return "Your selected model is unavailable. Choose another model or Auto.";
  } else if (!data.defaultModelId && !data.compatibilityMode)
    return "No default model is available. An administrator must configure one.";
  return undefined;
}
export function ModelSelector({
  data,
  loading,
  error,
  selected,
  onChange,
  disabled = false,
  compact = false,
  field = false,
  label,
  triggerClassName,
  prefixIcon,
  valueLabel,
}: {
  data?: AvailableEditingModels;
  loading: boolean;
  error?: boolean;
  selected: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  compact?: boolean;
  field?: boolean;
  label?: string;
  triggerClassName?: string;
  prefixIcon?: ReactNode;
  valueLabel?: string;
}) {
  if (field && loading)
    return (
      <div role="status" aria-label="Checking model availability">
        <AppSkeleton className="h-8 w-full" />
      </div>
    );
  if (loading)
    return (
      <div
        role="status"
        className="flex min-h-9 items-center gap-2 text-xs text-muted-foreground"
      >
        <AppSpinner size="xs" />{" "}
        {compact ? "Checking models…" : "Checking model availability…"}
      </div>
    );
  if (error)
    return (
      <p
        role="status"
        className={
          field
            ? "flex min-h-8 items-center text-xs text-muted-foreground"
            : "max-w-sm text-xs leading-5 text-muted-foreground"
        }
      >
        {compact
          ? "Models unavailable"
          : "Model settings couldn’t be loaded. Try again when the service is available."}
      </p>
    );
  const invalid = modelSelectionError(data, selected);
  const chosen = data?.models.find(
    (m) => m.id === (selected === "auto" ? data.defaultModelId : selected),
  );
  const eligible = data?.models.filter((m) => m.selectable) ?? [];
  if (
    compact &&
    !data?.defaultModelId &&
    !data?.compatibilityMode &&
    (!data?.selectionAllowed || !eligible.length)
  )
    return (
      <p
        role="status"
        className="flex min-h-8 items-center text-xs text-muted-foreground"
      >
        AI unavailable
      </p>
    );
  return (
    <div className="min-w-0 space-y-1.5">
      {data?.selectionAllowed ? (
        <AppSelect
          aria-label="AI model"
          label={label}
          size="sm"
          value={selected}
          onValueChange={onChange}
          disabled={disabled}
          triggerClassName={triggerClassName}
          prefixIcon={prefixIcon}
          valueLabel={valueLabel}
          wrapperClassName={
            field
              ? "min-w-0 w-full"
              : compact
                ? "min-w-0 w-32"
                : "min-w-0 w-full sm:w-64"
          }
          options={[
            {
              value: "auto",
              label: compact && !valueLabel ? "Auto" : "Auto (Recommended)",
              description: "Automatic model routing",
            },
            ...(selected !== "auto" && !eligible.some((m) => m.id === selected)
              ? [
                  {
                    value: selected,
                    label: "Selected model unavailable",
                    disabled: true,
                  },
                ]
              : []),
            ...eligible.map((m) => ({
              value: m.id,
              label: m.displayName,
              description:
                m.provider + (m.description ? " · " + m.description : ""),
            })),
          ]}
        />
      ) : valueLabel ? (
        <p className={triggerClassName}>
          {prefixIcon}
          <span className="grid min-w-0 gap-0.5 text-start">
            <span className="text-xs leading-tight text-muted-foreground">
              {valueLabel}
            </span>
            <span className="truncate font-medium leading-tight">Auto</span>
          </span>
        </p>
      ) : (
        <p className="flex min-h-8 items-center gap-2 text-xs text-muted-foreground">
          <span className="size-1.5 shrink-0 rounded-full bg-primary" />
          {compact && prefixIcon ? (
            "AI model: Auto"
          ) : compact ? (
            "Auto"
          ) : (
            <>AI model: {chosen?.displayName ?? "Auto"} · Automatic routing</>
          )}
        </p>
      )}
      {data && !data.selectionAllowed && selected !== "auto" && (
        <AppButton
          type="button"
          variant="link"
          size="sm"
          disabled={disabled}
          onClick={() => onChange("auto")}
        >
          Use Auto for your current plan
        </AppButton>
      )}
      {invalid && !compact && (
        <p role="alert" className="max-w-sm text-xs leading-5 text-destructive">
          {invalid}
        </p>
      )}
    </div>
  );
}
