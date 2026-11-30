import {
  LegacyClipIndex,
  ProjectClipDetail,
} from "@/features/projects/ProjectClipDetail";

export default async function ClipPage({
  params,
}: {
  params: Promise<{ id: string; clipId: string }>;
}) {
  const { id, clipId } = await params;
  return /^\d{1,15}$/.test(clipId) ? (
    <LegacyClipIndex key={`${id}:${clipId}`} id={id} index={Number(clipId)} />
  ) : (
    <ProjectClipDetail key={`${id}:${clipId}`} id={id} clipId={clipId} />
  );
}
