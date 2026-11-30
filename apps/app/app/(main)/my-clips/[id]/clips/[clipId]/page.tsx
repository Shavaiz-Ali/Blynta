import { redirect } from "next/navigation";
import { clipHref } from "@/features/projects/presentation";

export default async function LegacyPage({
  params,
}: {
  params: Promise<{ id: string; clipId: string }>;
}) {
  const { id, clipId } = await params;
  redirect(clipHref(id, clipId));
}
