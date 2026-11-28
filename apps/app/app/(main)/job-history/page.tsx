import { JobHistoryPage } from "@/features/production/JobHistoryPage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tool?: string }>;
}) {
  const tool = (await searchParams).tool === "long" ? "long" : "short";
  return <JobHistoryPage tool={tool} />;
}
