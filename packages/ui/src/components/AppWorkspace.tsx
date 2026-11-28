"use client";

import type {
  AriaAttributes,
  ComponentProps,
  MouseEventHandler,
  ReactNode,
  ReactElement,
} from "react";
import { cn } from "../lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "../primitives/tooltip";

export function AppHeader({ className, ...props }: ComponentProps<"header">) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-14 items-center gap-2 px-4 sm:px-5 bg-background/90 backdrop-blur-sm border-b border-border/70 shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export function AppSidebar({
  collapsed = false,
  variant = "default",
  className,
  ...props
}: ComponentProps<"aside"> & {
  collapsed?: boolean;
  variant?: "default" | "floating";
}) {
  return (
    <aside
      className={cn(
        "hidden md:flex shrink-0 flex-col text-sidebar-foreground",
        variant === "floating"
          ? "min-h-0"
          : [
              "h-screen border-r border-sidebar-border bg-sidebar transition-all duration-300 ease-in-out",
              collapsed ? "w-[60px]" : "w-[220px] lg:w-[240px]",
            ],
        className,
      )}
      {...props}
    />
  );
}

export function AppSidebarGroup({
  label,
  collapsed = false,
  keepLabel = false,
  className,
  children,
}: {
  label: string;
  collapsed?: boolean;
  keepLabel?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex flex-col", className)}
    >
      {(!collapsed || keepLabel) && (
        <p data-slot="sidebar-group-label" aria-hidden="true">
          {label}
        </p>
      )}
      {children}
    </div>
  );
}

export function AppSidebarItem({
  label,
  icon,
  active = false,
  collapsed = false,
  disabled = false,
  badge,
  href,
  onClick,
  renderLink,
  rail = false,
  appearance = "default",
  keepLabel = false,
  className,
  ...accessibility
}: {
  label: string;
  icon: ReactNode;
  active?: boolean;
  collapsed?: boolean;
  disabled?: boolean;
  badge?: ReactNode;
  href?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement | HTMLButtonElement>;
  rail?: boolean;
  appearance?: "default" | "soft";
  keepLabel?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-controls"?: string;
  "aria-expanded"?: boolean;
  "aria-haspopup"?: AriaAttributes["aria-haspopup"];
  "aria-pressed"?: boolean;
  renderLink?: (props: {
    className: string;
    children: ReactNode;
    onClick?: MouseEventHandler<HTMLAnchorElement | HTMLButtonElement>;
    title?: string;
    "aria-current"?: "page";
  }) => ReactElement;
}) {
  const showTooltip = collapsed && !rail;
  const focusableDisabled = disabled && showTooltip && appearance === "soft";
  const classes = cn(
    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all w-full",
    appearance === "soft" && "min-h-9 rounded-md text-sm transition-colors",
    collapsed && "justify-center px-2",
    rail && "flex-col justify-center gap-1.5 px-1 py-2 text-[10px] min-h-14",
    disabled
      ? "opacity-40 cursor-not-allowed text-muted-foreground"
      : active
        ? appearance === "soft"
          ? "bg-selected font-semibold text-sidebar-accent-foreground"
          : "bg-primary text-primary-foreground font-semibold shadow-xs"
        : appearance === "soft"
          ? "cursor-pointer text-sidebar-foreground hover:bg-sidebar-accent"
          : "text-muted-foreground hover:bg-sidebar-accent! dark:hover:text-foreground hover:text-sidebar-accent-foreground! cursor-pointer",
    className,
  );
  const children = (
    <>
      <span
        data-slot="sidebar-item-icon"
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center",
          appearance === "soft"
            ? "[&>svg]:size-[18px]"
            : "[&>svg]:h-4 [&>svg]:w-4",
        )}
      >
        {icon}
      </span>
      {(!collapsed || rail || keepLabel) && (
        <>
          <span
            data-slot="sidebar-item-label"
            className={cn("truncate", !rail && "flex-1 text-left")}
          >
            {label}
          </span>
          {badge && keepLabel ? (
            <span data-slot="sidebar-item-badge">{badge}</span>
          ) : (
            badge
          )}
        </>
      )}
    </>
  );
  const props = {
    ...accessibility,
    "aria-label":
      accessibility["aria-label"] ?? (showTooltip ? label : undefined),
    className: classes,
    children,
    onClick: disabled ? undefined : onClick,
    title: collapsed && rail ? label : undefined,
    "aria-current": active && href ? ("page" as const) : undefined,
  };
  const element =
    href && !disabled ? (
      renderLink ? (
        renderLink(props)
      ) : (
        <a href={href} {...props} />
      )
    ) : (
      <button
        type="button"
        disabled={disabled && !focusableDisabled}
        aria-disabled={focusableDisabled || undefined}
        aria-pressed={appearance === "soft" ? undefined : active}
        {...props}
        aria-label={props["aria-label"] ?? label}
      />
    );
  return showTooltip || keepLabel ? (
    <Tooltip>
      <TooltipTrigger render={element} disabled={!showTooltip} />
      {showTooltip && (
        <TooltipContent side="right" className="text-xs" aria-hidden="true">
          {keepLabel ? (props["aria-label"] ?? label) : label}
        </TooltipContent>
      )}
    </Tooltip>
  ) : (
    element
  );
}
