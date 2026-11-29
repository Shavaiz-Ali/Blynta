import { productSignInDestination } from "@blynta/auth/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DashboardHome } from "@/features/dashboard/components/DashboardHome";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ workflow?: string | string[] }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect(await productSignInDestination());
  }

  const { workflow } = await searchParams;
  const initialWorkflow =
    workflow === "captions" || workflow === "transcription"
      ? workflow
      : "clips";
  return (
    <DashboardHome key={initialWorkflow} initialWorkflow={initialWorkflow} />
  );
}
