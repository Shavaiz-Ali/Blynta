export const appTableSurfaceClassName =
  "min-w-0 overflow-clip rounded-xl border border-[var(--glass-edge,var(--border))] bg-[var(--glass-panel-fill,var(--card))]";

export const recordListClasses = {
  container: appTableSurfaceClassName,
  toolbar:
    "flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 p-3 sm:p-3.5 rounded-lg border border-border/70 bg-card/60 backdrop-blur-sm shadow-xs",
  rowPadding: "px-3 py-3 sm:px-4",
  neutralBadge:
    "bg-muted text-muted-foreground border-border/60 text-[11px] font-medium px-2 py-0.5",
} as const;
