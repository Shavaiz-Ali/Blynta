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

export function AppStatusBadge({
  tone,
  icon,
  children,
}: {
  tone: keyof typeof tones;
  icon?: ReactNode;
  children: ReactNode;
}) {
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
