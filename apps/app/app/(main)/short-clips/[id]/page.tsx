import { SourceVideoDetails } from "@/features/jobs";

export default async function ShortClipJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SourceVideoDetails jobId={id} shortTool />;
}
