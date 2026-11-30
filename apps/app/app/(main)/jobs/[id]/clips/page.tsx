import { redirect } from "next/navigation";
import { projectHref } from "@/features/projects/presentation";

export default async function LegacyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(projectHref(id));
}
