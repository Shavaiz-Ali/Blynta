import { TranscriptionPage } from "@/features/production/TranscriptionPage";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ job?: string }>;
}) {
  const { job } = await searchParams;
  return <TranscriptionPage initialJob={job} />;
}
