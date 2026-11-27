"use client";
import { useState } from "react";
import { AppNotificationControl } from "@blynta/ui";
import { NotificationDropdown } from "./NotificationDropdown";
import { useUnreadCountQuery } from "../queries";
export interface NotificationBellProps {
  className?: string;
  indicator?: "count" | "dot";
}
export function NotificationBell({
  className,
  indicator,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const { data } = useUnreadCountQuery();
  return (
    <AppNotificationControl
      unreadCount={data?.count}
      open={open}
      onOpenChange={setOpen}
      className={className}
      indicator={indicator}
    >
      <NotificationDropdown onClose={() => setOpen(false)} />
    </AppNotificationControl>
  );
}
