"use client";

import {
  AppButton,
  AppInput,
  AppSelect,
  AppTabs,
  AppTabsList,
  AppTabsTrigger,
} from "@blynta/ui";
import {
  Activity,
  Coins,
  CreditCard,
  Film,
  Gift,
  ListFilter,
  Search,
  UserRound,
} from "lucide-react";
import {
  ActivityCategory,
  ActivityStatus,
  type ListActivitiesOptions,
} from "../types";
import styles from "./Activity.module.css";

type Category = ListActivitiesOptions["category"];

const tabs = [
  { value: "all", label: "All Activity", Icon: Activity },
  { value: ActivityCategory.JOB, label: "Video Jobs", Icon: Film },
  { value: ActivityCategory.CREDIT, label: "Credits", Icon: Coins },
  { value: ActivityCategory.BILLING, label: "Billing", Icon: CreditCard },
  { value: "account-auth", label: "Account & Auth", Icon: UserRound },
  { value: ActivityCategory.REFERRAL, label: "Referrals", Icon: Gift },
] as const;

const statusOptions = [
  { value: "all", label: "All statuses" },
  { value: ActivityStatus.SUCCESS, label: "Success" },
  { value: ActivityStatus.PENDING, label: "Processing" },
  { value: ActivityStatus.FAILED, label: "Failed" },
  { value: ActivityStatus.CANCELLED, label: "Cancelled" },
];

export function ActivityFilterBar({
  activeCategory,
  onSelectCategory,
  activeStatus,
  onSelectStatus,
  search,
  onSearchChange,
  onResetFilters,
}: {
  activeCategory: Category;
  onSelectCategory: (category: Category) => void;
  activeStatus?: ActivityStatus;
  onSelectStatus: (status?: ActivityStatus) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onResetFilters: () => void;
}) {
  return (
    <div className="min-w-0 space-y-3">
      <AppTabs
        value={activeCategory ?? "all"}
        onValueChange={(value) =>
          onSelectCategory(value === "all" ? undefined : (value as Category))
        }
      >
        <AppTabsList
          variant="primary"
          size="lg"
          aria-label="Activity categories"
          className={styles.tabList}
        >
          {tabs.map(({ value, label, Icon }) => (
            <AppTabsTrigger
              key={value}
              value={value}
              variant="primary"
              size="lg"
            >
              <Icon aria-hidden="true" className="size-4" /> {label}
            </AppTabsTrigger>
          ))}
        </AppTabsList>
      </AppTabs>
      <div className={styles.filters}>
        <AppInput
          type="search"
          aria-label="Search activity"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          maxLength={200}
          size="lg"
          placeholder="Search by action, keyword, or ID..."
          prefixIcon={<Search aria-hidden="true" className="size-4" />}
          className="workspace-glass-control"
        />
        <AppSelect
          aria-label="Filter by status"
          value={activeStatus ?? "all"}
          onValueChange={(value) =>
            onSelectStatus(
              value === "all" ? undefined : (value as ActivityStatus),
            )
          }
          size="lg"
          options={statusOptions}
          prefixIcon={<ListFilter aria-hidden="true" className="size-4" />}
          triggerClassName="workspace-glass-control"
        />
        {(activeCategory || activeStatus || search.trim()) && (
          <AppButton variant="ghost" size="sm" onClick={onResetFilters}>
            Clear filters
          </AppButton>
        )}
      </div>
    </div>
  );
}
