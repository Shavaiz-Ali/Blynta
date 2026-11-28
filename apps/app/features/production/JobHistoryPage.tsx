"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { AppButton, AppPanelTabs } from "@blynta/ui";
import { PageContent } from "@/components/layout/PageContent";
import { PageHeading } from "@/components/layout/PageHeading";
import { HistoryList } from "./WorkHistory";

type Tool = "short" | "long";

const tabs = (["short", "long"] as const).map((value) => ({
  value,
  label: value === "short" ? "Short Clips" : "Long Clips",
  panel: <HistoryList tool={value} />,
}));

export function JobHistoryPage({ tool }: { tool: Tool }) {
  const router = useRouter();
  return (
    <PageContent>
      <PageHeading
        title="Jobs"
        actions={
          <AppButton
            nativeButton={false}
            render={
              <Link href={tool === "short" ? "/short-clips" : "/long-clips"} />
            }
            icon={<Plus className="size-4" aria-hidden="true" />}
            className="min-h-9 hover:bg-(--primary-hover)"
          >
            {tool === "short" ? "New short clips" : "New analysis"}
          </AppButton>
        }
      />
      <div className="@container/job-history">
        <AppPanelTabs
          label="Job history"
          value={tool}
          tabs={tabs}
          appearance="segmented"
          activation="manual"
          keepMounted={false}
          onChange={(next) =>
            router.push(
              next === "long" ? "/job-history?tool=long" : "/job-history",
              { scroll: false },
            )
          }
        />
      </div>
    </PageContent>
  );
}
