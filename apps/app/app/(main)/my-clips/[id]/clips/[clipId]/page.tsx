import { productSignInDestination } from "@blynta/auth/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ClipDetailView } from "@/features/jobs";

export const dynamic = "force-dynamic";

export default async function ClipStudioPage({
  params,
}: {
  params: Promise<{ id: string; clipId: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect(await productSignInDestination());
  }

  const { id, clipId } = await params;

  return <ClipDetailView key={`${id}:${clipId}`} jobId={id} clipId={clipId} />;
}
