"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import * as React from "react";
import { PageContent } from "@/components/layout/PageContent";

import { AppButton } from "@blynta/ui";
import { AppTabs, AppTabItem } from "@blynta/ui";
import { Badge } from "@/components/ui/badge";
import { CheckCheckIcon } from "./icons";
import {
  NotificationList,
  NotificationCategoryTabs,
  NotificationCategoryTabValue,
  categoryTabToFilter,
} from "./NotificationList";
import {
  useMarkAllAsReadMutation,
  useNotificationsQuery,
  useUnreadCountQuery,
} from "../queries";
import { NotificationStatus } from "../types";

export function NotificationsPage() {
  const [filterType, setFilterType] = React.useState<"all" | "unread">("all");
  const [categoryTab, setCategoryTab] =
    React.useState<NotificationCategoryTabValue>("all");
  const [page, setPage] = React.useState(1);
  const limit = 15;

  const { data: unreadData } = useUnreadCountQuery();
  const unreadCount = unreadData?.count ?? 0;
  const hasUnread = unreadCount > 0;

  const markAllAsRead = useMarkAllAsReadMutation();

  // Reset page to 1 when filters change
  const handleFilterChange = (val: string) => {
    setFilterType(val as "all" | "unread");
    setPage(1);
  };

  const handleCategoryChange = (val: NotificationCategoryTabValue) => {
    setCategoryTab(val);
    setPage(1);
  };

  const selectedCategory = categoryTabToFilter(categoryTab);
  const selectedStatus =
    filterType === "unread" ? NotificationStatus.UNREAD : undefined;

  // Query notifications to get pagination info
  const { data, isLoading } = useNotificationsQuery({
    page,
    limit,
    status: selectedStatus,
    category: selectedCategory,
  });

  const totalItems = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const handleMarkAll = () => {
    markAllAsRead.mutate();
  };

  const tabs: AppTabItem[] = [
    {
      value: "all",
      label: "All Notifications",
    },
    {
      value: "unread",
      label: "Unread",
      badge: hasUnread ? (
        <Badge
          variant="default"
          className="ml-1.5 h-4 min-w-4 px-1 text-[10px] font-bold rounded-full"
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </Badge>
      ) : undefined,
    },
  ];

  return (
    <PageContent>
      <div className="space-y-6 max-w-4xl">
        <PageHeading
          title="Notifications"
          description={
            hasUnread ? (
              <span className="tabular-nums">{unreadCount} unread</span>
            ) : undefined
          }
          actions={
            <AppButton
              variant="outline"
              onClick={handleMarkAll}
              disabled={!hasUnread}
              isLoading={markAllAsRead.isPending}
              icon={<CheckCheckIcon aria-hidden="true" />}
            >
              Mark all as read
            </AppButton>
          }
        />

        {/* ── Filters & Category Bar ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-border/60">
          <AppTabs
            value={filterType}
            onValueChange={handleFilterChange}
            tabs={tabs}
            variant="line"
            size="sm"
          />

          <div className="flex items-center gap-2">
            <NotificationCategoryTabs
              value={categoryTab}
              onChange={handleCategoryChange}
              className="w-full sm:w-auto"
            />
          </div>
        </div>

        {/* ── Notifications Content Container ── */}
        <div className="rounded-lg border bg-card p-2 sm:p-4">
          <NotificationList
            options={{
              page,
              limit,
              status: selectedStatus,
              category: selectedCategory,
            }}
            limit={limit}
            compact={false}
            showActions={true}
            maxHeight="none"
          />

          {/* ── Pagination Controls ── */}
          {totalPages > 1 && (
            <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between px-2 text-xs">
              <span className="text-muted-foreground">
                Showing {(page - 1) * limit + 1}–
                {Math.min(page * limit, totalItems)} of {totalItems}
              </span>

              <div className="flex items-center gap-1.5">
                <AppButton
                  variant="outline"
                  size="xs"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || isLoading}
                  className="h-7 px-2.5 text-xs"
                >
                  Previous
                </AppButton>
                <span className="px-2 text-xs font-medium text-foreground">
                  {page} / {totalPages}
                </span>
                <AppButton
                  variant="outline"
                  size="xs"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || isLoading}
                  className="h-7 px-2.5 text-xs"
                >
                  Next
                </AppButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </PageContent>
  );
}
