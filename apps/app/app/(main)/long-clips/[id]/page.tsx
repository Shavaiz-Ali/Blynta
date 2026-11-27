import { LongClipResult } from "@/features/production/LongClipResult";

export default async function LongClipJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LongClipResult jobId={id} />;
}
