"use client";
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import { AppButton } from "./AppButton";
import { cn } from "../lib/utils";
export function AppDisclosure({
  title,
  children,
  defaultOpen = true,
  className,
  triggerClassName,
  appearance = "default",
  summary,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  triggerClassName?: string;
  appearance?: "default" | "inline";
  summary?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  if (appearance === "inline") {
    return (
      <Collapsible defaultOpen={defaultOpen} className={className}>
        <div data-slot="disclosure-summary">
          {summary}
          <CollapsibleTrigger
            render={
              <AppButton
                type="button"
                variant="ghost"
                size="sm"
                className={triggerClassName}
                icon={<ChevronDown aria-hidden="true" />}
                iconPosition="right"
              />
            }
          >
            {title}
          </CollapsibleTrigger>
        </div>
        <CollapsiblePanel keepMounted>{children}</CollapsiblePanel>
      </Collapsible>
    );
  }

  return (
    <section className={cn("mt-3", className)}>
      <AppButton
        variant="ghost"
        size="sm"
        className={cn("w-full justify-start", triggerClassName)}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        icon={<ChevronDown className={open ? "" : "-rotate-90"} />}
        iconPosition="right"
      >
        {title}
      </AppButton>
      <div id={id} hidden={!open} className="pt-3">
        {children}
      </div>
    </section>
  );
}
