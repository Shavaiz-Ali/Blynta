"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppSpinner } from "@blynta/ui";
import { AuthMethodCard } from "./AuthMethodCard";
import {
  SignupForm,
  type SignupFormValues,
} from "@/features/auth/components/SignupForm";
import { VerifyOtpDialog } from "@/features/auth/components/VerifyOtpDialog";
import type { AuthProvider } from "@/features/auth/types";
import { useSignup, useVerifyOtp, useResendOtp } from "@/features/auth/queries";

import { toast } from "sonner";
import { signIn } from "next-auth/react";

export interface SignupContainerProps {
  /** Enabled provider strings from GET /auth/providers (e.g. ["local","google","facebook"]) */
  enabledProviders?: AuthProvider[];
}

function SignupContainerInner({ enabledProviders }: SignupContainerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const refCode = searchParams.get("ref") || undefined;
  const source = searchParams.get("from");
  const logoutMode =
    searchParams.get("mode") === "product-logout" &&
    (source === "main" || source === "studio");
  const transaction = searchParams.get("transaction");
  const continuation =
    transaction && /^[A-Za-z0-9_-]{43}$/.test(transaction)
      ? "?transaction=" +
        transaction +
        (["blynta-main", "blynta-studio"].includes(
          searchParams.get("client") || "",
        )
          ? "&client=" + searchParams.get("client")
          : "")
      : "";
  const loginUrl = logoutMode
    ? `/login?mode=product-logout&from=${source}`
    : "/login" + continuation;
  const redirectTo = logoutMode ? loginUrl : "/continue" + continuation;

  const [currentEmail, setCurrentEmail] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [otpOpen, setOtpOpen] = React.useState(false);

  const signupMutation = useSignup({
    onSuccess: (data) => {
      setOtpOpen(true);
      toast.success(
        `Verification code sent to ${data.email}. Please check your inbox!`,
      );
    },
  });

  const verifyOtpMutation = useVerifyOtp({
    onSuccess: async () => {
      setOtpOpen(false);
      toast.success("Email verified successfully! Signing you in...");

      try {
        const result = await signIn("credentials", {
          email: currentEmail,
          password: currentPassword,
          redirect: false,
          redirectTo,
        });

        if (result?.error) {
          toast.info("Account verified. Please sign in with your credentials.");
          router.push(loginUrl);
          return;
        }

        window.location.assign(redirectTo);
      } catch {
        router.push(loginUrl);
      }
    },
  });

  const resendOtpMutation = useResendOtp({
    onSuccess: (data) => {
      toast.info(data.message || "Verification code resent to your email.");
    },
    onError: (err) => {
      const message =
        err?.message || "Failed to resend code. Please try again.";
      toast.error(message);
    },
  });

  async function handleSubmit(values: SignupFormValues) {
    verifyOtpMutation.reset();
    setCurrentEmail(values.email);
    setCurrentPassword(values.password);

    try {
      await signupMutation.mutateAsync({
        email: values.email,
        password: values.password,
        ref: refCode,
        acceptedTerms: true,
      });
    } catch {
      // The form shows the mutation error and retains the entered values.
    }
  }

  function handleOtpVerify(code: string) {
    if (
      !currentEmail ||
      verifyOtpMutation.isPending ||
      resendOtpMutation.isPending
    )
      return;
    verifyOtpMutation.mutate({
      email: currentEmail,
      otp: code,
    });
  }

  function handleOtpResend() {
    if (
      !currentEmail ||
      verifyOtpMutation.isPending ||
      resendOtpMutation.isPending
    )
      return;
    verifyOtpMutation.reset();
    resendOtpMutation.mutate(currentEmail);
  }

  return (
    <AuthMethodCard
      title="Create your account"
      description="Get started with Blynta in seconds."
      emailDescription="Use your email and a password to get started."
      redirectTo={redirectTo}
      enabledProviders={enabledProviders}
      emailPending={signupMutation.isPending || verifyOtpMutation.isPending}
      footer={
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={loginUrl}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Log in
          </Link>
        </p>
      }
    >
      {signupMutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {signupMutation.error.message ||
            "Failed to create account. Please try again."}
        </p>
      )}
      <SignupForm
        onSubmit={handleSubmit}
        isSubmitting={signupMutation.isPending}
      />

      <VerifyOtpDialog
        open={otpOpen}
        onOpenChange={setOtpOpen}
        email={currentEmail || "your email"}
        onVerify={handleOtpVerify}
        onResend={handleOtpResend}
        verifying={verifyOtpMutation.isPending}
        resending={resendOtpMutation.isPending}
        error={verifyOtpMutation.error?.message}
      />
    </AuthMethodCard>
  );
}

export function SignupContainer(props: SignupContainerProps) {
  return (
    <React.Suspense fallback={<AppSpinner label="Loading sign-up options" />}>
      <SignupContainerInner {...props} />
    </React.Suspense>
  );
}
