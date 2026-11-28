"use client";

import type { ReactNode } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { cn } from "../lib/utils";

export function AppPanelTabs<T extends string>({
  label,
  value,
  onChange,
  tabs,
  children,
  locked,
  appearance = "default",
  keepMounted = true,
  activation,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  tabs: readonly {
    value: T;
    label: string;
    icon?: ReactNode;
    panel: ReactNode;
  }[];
  children?: ReactNode;
  locked?: boolean;
  appearance?: "default" | "segmented";
  keepMounted?: boolean;
  activation?: "automatic" | "manual";
}) {
  const segmented = appearance === "segmented";
  return (
    <Tabs
      value={value}
      activation={activation}
      onValueChange={(next) => {
        if (next && !locked) onChange(next);
      }}
    >
      <TabsList
        aria-label={label}
        className={cn(
          segmented
            ? "inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/60 p-1"
            : "flex gap-5 border-b px-5 sm:gap-7 sm:px-7",
        )}
      >
        {tabs.map((tab) => (
          <TabsTab
            key={tab.value}
            type="button"
            value={tab.value}
            disabled={locked && tab.value !== value}
            className={cn(
              "inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground",
              segmented
                ? "min-h-8 rounded-md border border-transparent px-3 focus-visible:outline-2 focus-visible:outline-ring data-selected:border-border data-selected:bg-card data-selected:font-semibold data-selected:text-foreground"
                : "min-h-12 border-b-2 border-transparent px-1 data-selected:border-primary data-selected:text-primary",
            )}
          >
            {tab.icon}
            {tab.label}
          </TabsTab>
        ))}
      </TabsList>
      {children}
      {tabs.map((tab) => (
        <TabsPanel
          value={tab.value}
          key={tab.value}
          keepMounted={keepMounted}
          className={segmented ? "mt-5" : undefined}
        >
          {tab.panel}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
