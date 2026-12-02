import { AuthRecovery } from "@blynta/ui";
import { productRestart } from "@/lib/authorization";
import { AuthExperience } from "@/features/auth/components/AuthExperience";
import { AuthCard } from "@/features/auth/components/AuthCard";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const retry = productRestart(params.client);
  if (
    typeof params.transaction === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(params.transaction)
  )
    retry.searchParams.set("restart", params.transaction);
  return (
    <AuthExperience>
      <AuthCard backToSignIn>
        <AuthRecovery
          embedded
          retryHref={retry.href}
          unavailable={params.reason === "service_unavailable"}
        />
      </AuthCard>
    </AuthExperience>
  );
}
