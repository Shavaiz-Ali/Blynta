import Link from "next/link";
import { Plus } from "lucide-react";
import { AppButton } from "@blynta/ui";
import { PageContent } from "@/components/layout/PageContent";
import { HistoryList } from "@/features/production/WorkHistory";

export default async function JobHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tool?: string }>;
}) {
  const tool = (await searchParams).tool === "long" ? "long" : "short";
  return (
    <PageContent>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Jobs</h1>
        <AppButton
          nativeButton={false}
          render={
            <Link href={tool === "short" ? "/short-clips" : "/long-clips"} />
          }
          icon={<Plus className="size-4" />}
        >
          {tool === "short" ? "New short clips" : "New analysis"}
        </AppButton>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <nav
          aria-label="Job history filters"
          className="flex flex-wrap gap-1 border-b p-2"
        >
          {(["short", "long"] as const).map((value) => (
            <Link
              href={
                value === "long" ? "/job-history?tool=long" : "/job-history"
              }
              key={value}
              aria-current={tool === value ? "page" : undefined}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted aria-[current=page]:bg-selected aria-[current=page]:font-semibold aria-[current=page]:text-primary"
            >
              {value === "short" ? "Short Clips" : "Long Clips"}
            </Link>
          ))}
        </nav>
        <HistoryList tool={tool} />
      </div>
    </PageContent>
  );
}
