import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { AuthCard, ForgotPasswordForm } from "@/features/auth";
import { AuthStepIcon } from "@/features/auth/components/AuthCard";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Reset Password | Blynta",
  description:
    "Enter your email address to receive a password reset link for your Blynta account.",
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await searchParams;
  if (typeof token === "string" && token)
    redirect(`/reset-password?token=${encodeURIComponent(token)}`);
  return (
    <AuthCard
      backToSignIn
      header={
        <>
          <AuthStepIcon>
            <Mail />
          </AuthStepIcon>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Forgot your password?
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and we’ll send you a link to reset your password.
          </p>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
