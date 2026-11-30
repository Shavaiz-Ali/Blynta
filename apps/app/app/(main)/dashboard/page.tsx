import { productSignInDestination } from "@blynta/auth/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DashboardHome } from "@/features/dashboard/components/DashboardHome";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    workflow?: string | string[];
    duration?: string | string[];
  }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect(await productSignInDestination());
  }

  const { workflow, duration } = await searchParams;
  const initialDuration =
    duration === "5-10" || duration === "10-20" ? duration : "short";
  const initialWorkflow =
    workflow === "captions" || workflow === "transcription"
      ? workflow
      : "clips";
  return (
    <DashboardHome
      key={`${initialWorkflow}:${initialDuration}`}
      initialWorkflow={initialWorkflow}
      initialDuration={initialDuration}
    />
  );
}
