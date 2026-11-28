"use client";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Radio } from "@base-ui/react/radio";
import { cn } from "../lib/utils";
export function AppRadioGroup({
  options,
  className,
  appearance = "default",
  ...props
}: RadioGroup.Props<string> & {
  options: { value: string; label: React.ReactNode; description?: string }[];
  appearance?: "default" | "segmented";
}) {
  const segmented = appearance === "segmented";
  return (
    <RadioGroup
      {...props}
      className={cn(
        segmented
          ? "flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-border bg-muted/60 p-1"
          : "grid gap-2",
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "flex cursor-pointer border text-sm",
            segmented
              ? "min-h-8 items-center gap-2 rounded-md border-transparent px-2.5 text-xs text-muted-foreground has-data-checked:border-border has-data-checked:bg-card has-data-checked:text-foreground"
              : "items-start gap-3 rounded-lg border-border bg-muted/20 p-3 has-data-checked:border-primary/50 has-data-checked:bg-primary/5",
          )}
        >
          <Radio.Root
            value={option.value}
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded-full border border-input outline-none data-checked:border-primary focus-visible:ring-2 focus-visible:ring-ring data-disabled:opacity-50",
              !segmented && "mt-0.5",
            )}
          >
            <Radio.Indicator className="size-2 rounded-full bg-primary" />
          </Radio.Root>
          <span>
            <span className="font-medium">{option.label}</span>
            {option.description && (
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                {option.description}
              </span>
            )}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
