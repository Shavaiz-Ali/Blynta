"use client";
import { LayoutGrid, List } from "lucide-react";
import { AppButton } from "./AppButton";
import { AppTabs } from "./AppTabs";
export type ViewMode = "grid" | "list";
export function AppViewModeToggle({
  mode,
  onChange,
  className,
  iconOnly = false,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  className?: string;
  iconOnly?: boolean;
}) {
  if (iconOnly) {
    return (
      <div role="group" aria-label="Project view" className={className}>
        {(
          [
            { value: "grid", label: "Grid view", Icon: LayoutGrid },
            { value: "list", label: "List view", Icon: List },
          ] as const
        ).map(({ value, label, Icon }) => (
          <AppButton
            key={value}
            variant="ghost"
            size="icon"
            aria-label={label}
            title={label}
            aria-pressed={value === mode}
            onClick={() => onChange(value)}
          >
            <Icon aria-hidden="true" />
          </AppButton>
        ))}
      </div>
    );
  }
  return (
    <AppTabs
      value={mode}
      onValueChange={(value) => onChange(value as ViewMode)}
      size="default"
      className={className}
      tabs={[
        {
          value: "grid",
          label: (
            <span
              className="flex items-center gap-1.5"
              title="Grid View (Thumbnails)"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only">Grid</span>
            </span>
          ),
        },
        {
          value: "list",
          label: (
            <span className="flex items-center gap-1.5" title="List View">
              <List className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only">List</span>
            </span>
          ),
        },
      ]}
    />
  );
}
