import type { ReactNode } from "react";
import { Badge } from "../primitives/badge";
import { cn } from "../lib/utils";

const tones = {
  success: "bg-success/12 text-success",
  info: "bg-info/14 text-info",
  warning: "bg-warning/12 text-warning",
  destructive: "bg-destructive/12 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};
const inlineTones = {
  success: "text-success",
  info: "text-info",
  warning: "text-warning",
  destructive: "text-destructive",
  neutral: "text-muted-foreground",
};

export function AppStatusBadge({
  tone,
  icon,
  children,
  appearance = "badge",
}: {
  tone: keyof typeof tones;
  icon?: ReactNode;
  children: ReactNode;
  appearance?: "badge" | "inline";
}) {
  if (appearance === "inline") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 font-medium [&>svg]:size-3.5",
          inlineTones[tone],
        )}
      >
        {icon}
        {children}
      </span>
    );
  }
  return (
    <Badge
      variant="secondary"
      className={cn(
        "h-auto max-w-full gap-1 whitespace-normal rounded-md border-0 px-1.5 py-0.5 text-xs font-medium leading-4 [&>svg]:size-3",
        tones[tone],
      )}
    >
      {icon}
      {children}
    </Badge>
  );
}
