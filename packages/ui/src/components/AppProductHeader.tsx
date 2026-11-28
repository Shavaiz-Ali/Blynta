"use client";

import {
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Menu,
  PanelLeft,
  Zap,
  Bell,
  Sun,
  Check,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useTheme } from "next-themes";
import { AppHeader } from "./AppWorkspace";
import { AppButton } from "./AppButton";
import { AppDialog } from "./AppDialog";
import { AppRedirectStatus } from "./AppRedirectStatus";
import { AppPopover } from "./AppPopover";
import { AppIdentityAvatar } from "./AppIdentityAvatar";
import { Badge } from "../primitives/badge";
import { Separator } from "../primitives/separator";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "../primitives/dropdown-menu";
import { cn } from "../lib/utils";

/** Shared product chrome. Product routes, data loading and auth stay in the apps. */
export function AppProductHeader({
  collapsed,
  onCollapse,
  onMenu,
  sidebarId,
  mobileNavigationId,
  mobileNavigationOpen,
  appearance = "default",
  children,
}: {
  collapsed: boolean;
  onCollapse: () => void;
  onMenu: () => void;
  sidebarId?: string;
  mobileNavigationId?: string;
  mobileNavigationOpen?: boolean;
  appearance?: "default" | "workspace";
  children: ReactNode;
}) {
  const workspace = appearance === "workspace";
  return (
    <AppHeader
      className={
        workspace
          ? "h-14 gap-2 border-border/65 bg-background px-3 backdrop-blur-none xl:px-5"
          : undefined
      }
    >
      <AppButton
        type="button"
        variant="ghost"
        size="icon"
        onClick={onMenu}
        className={cn(
          "md:hidden h-8 w-8 rounded-lg -ml-1",
          workspace &&
            "m-0 h-9 w-9 rounded-md text-muted-foreground hover:text-foreground",
        )}
        aria-label="Open menu"
        aria-expanded={mobileNavigationOpen}
        aria-controls={mobileNavigationOpen ? mobileNavigationId : undefined}
      >
        <Menu className="h-4.5 w-4.5" />
      </AppButton>
      <div className="hidden md:flex items-center gap-2 shrink-0">
        <AppButton
          type="button"
          variant="ghost"
          size="icon"
          onClick={onCollapse}
          className={cn(
            "h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground",
            workspace &&
              "size-9 rounded-md border-transparent aria-expanded:bg-transparent aria-expanded:text-muted-foreground aria-expanded:hover:bg-muted aria-expanded:hover:text-foreground [&_svg]:size-4",
          )}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          aria-controls={sidebarId}
        >
          <PanelLeft className="h-4.5 w-4.5" />
        </AppButton>
        {!workspace && <div className="h-5 w-px bg-border/80 shrink-0" />}
      </div>
      <div className="flex-1 min-w-0 flex items-center">{children}</div>
    </AppHeader>
  );
}

export function AppHeaderActions({
  credits,
  theme,
  appearance = "default",
  notifications,
  account,
}: {
  credits?: ReactNode;
  theme?: ReactNode;
  appearance?: "default" | "workspace";
  notifications: ReactNode;
  account: ReactNode;
}) {
  return (
    <div
      className={cn(
        "ml-auto flex items-center gap-1.5 sm:gap-2",
        appearance === "workspace" && "shrink-0 gap-0.5 sm:gap-2",
      )}
    >
      {credits}
      {theme}
      {notifications}
      {account}
    </div>
  );
}

export function AppCreditsControl({
  balance,
  reserved,
  plan,
  allowance,
  resetAt,
  error,
  billingLink,
  usageLink,
  appearance = "default",
  triggerClassName,
}: {
  balance?: number;
  reserved?: number;
  plan?: string;
  allowance?: number;
  resetAt?: string;
  error?: string;
  billingLink?: ReactElement;
  usageLink?: ReactElement;
  appearance?: "default" | "summary" | "icon" | "compact";
  triggerClassName?: string;
}) {
  const paid = plan === "pro" || plan === "business";
  const icon = (
    <Zap className="size-5 shrink-0 fill-current" aria-hidden="true" />
  );
  return (
    <AppPopover
      contentClassName="w-64 p-4 rounded-xl"
      trigger={
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-card border border-border/80 hover:border-primary/40 text-xs font-semibold text-foreground transition-colors shadow-xs cursor-pointer",
            appearance === "summary" &&
              "flex w-full min-w-0 gap-2.5 bg-background p-2 text-left shadow-none hover:bg-muted",
            appearance === "icon" &&
              "mx-auto flex size-10 justify-center bg-selected p-0 text-primary shadow-none",
            appearance === "compact" &&
              "flex min-h-9 w-full gap-2.5 rounded-md border-0 bg-transparent px-2.5 text-left text-sm shadow-none hover:bg-muted",
            triggerClassName,
          )}
          title="View credit balance"
          aria-label="View credit balance"
        >
          {appearance === "summary" ? (
            <>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-selected text-primary">
                {icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold tabular-nums">
                  {balance ?? "—"} credits
                </span>
                {plan && (
                  <span className="block truncate text-xs font-normal capitalize text-muted-foreground">
                    {plan} plan
                  </span>
                )}
              </span>
              <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            </>
          ) : appearance === "compact" ? (
            <>
              <Zap
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="flex-1 truncate tabular-nums">
                {balance ?? "—"} credits
              </span>
              <ChevronRight
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </>
          ) : appearance === "icon" ? (
            icon
          ) : (
            <>
              <Zap className="h-3.5 w-3.5 text-primary fill-primary shrink-0" />
              <span className="tabular-nums font-bold">{balance ?? "—"}</span>
              <span className="text-[11px] text-muted-foreground hidden sm:inline font-normal">
                credits
              </span>
            </>
          )}
        </button>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Credit Balance</p>
          {plan && (
            <Badge
              variant="secondary"
              className="text-[10px] h-5 px-1.5 font-bold uppercase tracking-wider"
            >
              {plan}
            </Badge>
          )}
        </div>
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : balance === undefined ? (
          <p className="text-xs text-muted-foreground">
            Loading account credits…
          </p>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Available</span>
              <span className="font-bold tabular-nums">{balance}</span>
            </div>
            {reserved !== undefined && (
              <p className="text-xs text-muted-foreground">
                {reserved} reserved for ongoing work
              </p>
            )}
            {allowance !== undefined && (
              <p className="text-xs text-muted-foreground">
                {allowance}{" "}
                {paid ? "included monthly" : "one-time credits · no renewal"} ·
                shared across Blynta
              </p>
            )}
            {paid && resetAt && (
              <p className="text-[11px] text-muted-foreground">
                Next allocation / renewal:{" "}
                {new Date(resetAt).toLocaleDateString()}
              </p>
            )}
          </div>
        )}
        {usageLink && (
          <AppButton
            size="sm"
            variant="ghost"
            nativeButton={false}
            render={usageLink}
            className="w-full"
          >
            View credits / usage
          </AppButton>
        )}
        {billingLink && (
          <>
            <Separator />
            <AppButton
              size="sm"
              nativeButton={false}
              render={billingLink}
              className="w-full"
            >
              <Zap className="h-3 w-3 fill-current" />
              {paid ? "Manage Plan" : "Upgrade for more"}
            </AppButton>
          </>
        )}
      </div>
    </AppPopover>
  );
}

export interface AppAccountIdentity {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  plan?: string | null;
}
export type AppAccountLink = { label: string } & (
  | { render: ReactElement; onClick?: never }
  | { render?: never; onClick: () => void }
);

export function AppLogoutDialog({
  open,
  onOpenChange,
  onSignOut,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut: (onSuccess: () => Promise<void>) => void | Promise<void>;
  finalFocus: ComponentProps<typeof AppDialog>["finalFocus"];
}) {
  const [loggingOut, setLoggingOut] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutPending = useRef(false);

  function changeOpen(next: boolean) {
    if (logoutPending.current || loggedOut) return;
    if (!next) setLogoutError("");
    onOpenChange(next);
  }

  async function confirmLogout() {
    if (logoutPending.current) return;
    logoutPending.current = true;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await onSignOut(async () => {
        setLoggedOut(true);
        await new Promise((resolve) => window.setTimeout(resolve, 1200));
      });
    } catch {
      setLoggedOut(false);
      setLogoutError("Unable to log out. Please try again.");
    } finally {
      logoutPending.current = false;
      setLoggingOut(false);
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={changeOpen}
      title={loggedOut ? "You're logged out" : "Log out?"}
      description={
        loggedOut
          ? "You have successfully logged out of this app."
          : "Are you sure you want to log out of your account?"
      }
      size="sm"
      titleClassName={loggedOut ? "text-center" : undefined}
      descriptionClassName={loggedOut ? "text-center" : undefined}
      finalFocus={finalFocus}
      dismissible={!loggingOut && !loggedOut}
      showCloseButton={!loggingOut && !loggedOut}
      bodyClassName="py-3"
      footer={
        !loggedOut && (
          <>
            <AppButton
              type="button"
              variant="outline"
              disabled={loggingOut}
              onClick={() => changeOpen(false)}
            >
              Cancel
            </AppButton>
            <AppButton
              type="button"
              variant="destructive"
              isLoading={loggingOut}
              onClick={confirmLogout}
            >
              Log out
            </AppButton>
          </>
        )
      }
    >
      {loggedOut && <AppRedirectStatus message="Returning to your account…" />}
      {logoutError && (
        <p role="alert" className="text-sm text-destructive">
          {logoutError}
        </p>
      )}
    </AppDialog>
  );
}

export function AppAccountMenu({
  profile,
  links,
  onSignOut,
  appearance = "default",
}: {
  profile: AppAccountIdentity;
  links: AppAccountLink[];
  onSignOut: ComponentProps<typeof AppLogoutDialog>["onSignOut"];
  appearance?: "default" | "workspace";
}) {
  const workspace = appearance === "workspace";
  const paid = profile.plan === "pro" || profile.plan === "business";
  const { theme, setTheme } = useTheme();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={menuTrigger}
          className={cn(
            "flex items-center gap-2.5 rounded-lg p-1 pr-2 hover:bg-muted/60 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 cursor-pointer",
            workspace && "min-h-10 gap-1.5 p-1 sm:gap-2.5",
          )}
          aria-label="User menu"
        >
          <div
            className={cn(
              "hidden sm:flex flex-col items-end leading-tight text-right min-w-0",
              workspace && "order-1 items-start text-left",
            )}
          >
            <span
              className={cn(
                "max-w-40 truncate text-xs font-semibold text-foreground",
                workspace && "max-w-32 text-sm",
              )}
            >
              {profile.name || profile.email || "Your account"}
            </span>
            {profile.plan && (
              <span
                className={cn(
                  "text-[11px] capitalize text-muted-foreground",
                  workspace && "text-xs",
                )}
              >
                {profile.plan} plan
              </span>
            )}
          </div>
          <AppIdentityAvatar
            name={profile.name || profile.email || "User"}
            src={profile.avatarUrl}
            className={
              workspace ? "order-0 size-8 rounded-full sm:size-10" : undefined
            }
          />
          {workspace && (
            <ChevronDown
              className="order-2 size-4 shrink-0"
              aria-hidden="true"
            />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={6}
          className="w-56 rounded-xl p-1.5"
        >
          <div className="px-2.5 py-2">
            <p className="text-xs font-semibold text-foreground truncate">
              {profile.name || "User Account"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              {profile.email}
            </p>
            {profile.plan && (
              <Badge
                variant="secondary"
                className={cn(
                  "mt-1.5 text-[10px] h-5 px-1.5 font-bold uppercase tracking-wider",
                  paid && "bg-primary/15 text-primary border-primary/25",
                )}
              >
                {profile.plan}
              </Badge>
            )}
          </div>
          <DropdownMenuSeparator />
          {links.map((link) => (
            <DropdownMenuItem
              key={link.label}
              render={link.render}
              onClick={link.onClick}
              className="rounded-lg text-xs cursor-pointer"
            >
              {link.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="rounded-lg text-xs cursor-pointer">
              <span className="flex items-center gap-2">
                <Sun className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Appearance</span>
              </span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-36 rounded-xl p-1">
              {["light", "dark", "system"].map((value) => (
                <DropdownMenuItem
                  key={value}
                  className="rounded-lg text-xs cursor-pointer flex items-center justify-between"
                  onClick={() => setTheme(value)}
                >
                  <span className="capitalize">{value}</span>
                  {theme === value && (
                    <Check className="h-3.5 w-3.5 text-primary" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="rounded-lg text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
            onClick={() => setLogoutOpen(true)}
          >
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AppLogoutDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        onSignOut={onSignOut}
        finalFocus={menuTrigger}
      />
    </>
  );
}

export function AppNotificationControl({
  unreadCount,
  children,
  open: controlledOpen,
  onOpenChange,
  className,
  indicator = "count",
}: {
  unreadCount?: number;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  indicator?: "count" | "dot";
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const count = unreadCount ?? 0;
  return (
    <AppPopover
      open={open}
      onOpenChange={onOpenChange || setLocalOpen}
      contentClassName="shadow-2xl overflow-hidden rounded-xl"
      trigger={
        <AppButton
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "relative h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors",
            open && "bg-muted/70 text-foreground",
            className,
          )}
          aria-label={
            count > 0 ? `Notifications, ${count} unread` : "Notifications"
          }
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {count > 0 && (
            <span
              className={cn(
                "absolute flex items-center justify-center rounded-full bg-primary font-bold text-primary-foreground tabular-nums",
                indicator === "dot"
                  ? "top-1.5 right-1.5 size-2.5 border border-background"
                  : cn(
                      "-top-0.5 -right-0.5 shadow-xs animate-in zoom-in-50 duration-200",
                      count > 9
                        ? "h-4 min-w-4 px-1 text-[9px]"
                        : "h-3.5 w-3.5 text-[9px]",
                    ),
              )}
              aria-hidden="true"
            >
              {indicator === "count" && (count > 99 ? "99+" : count)}
            </span>
          )}
        </AppButton>
      }
    >
      {children}
    </AppPopover>
  );
}
