"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Mail, ShieldCheck } from "lucide-react";
import { AppButton, AppInput, AppSpinner } from "@blynta/ui";
import { AuthCard } from "@/features/auth";
import { AuthStepIcon } from "@/features/auth/components/AuthCard";
import { useVerifyOtp, useResendOtp } from "@/features/auth/queries";

function VerificationForm() {
  const search = useSearchParams();
  const [email, setEmail] = useState(search.get("email") || "");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const verify = useVerifyOtp({
    onSuccess: () => window.location.assign("/login"),
    onError: () =>
      setError("Invalid or expired code. Request a new code and try again."),
  });
  const resend = useResendOtp({
    onSuccess: () =>
      setNotice("If this account needs verification, a new code was sent."),
    onError: () => setError("Unable to send a code. Please try again later."),
  });
  return (
    <AuthCard
      backToSignIn
      header={
        <>
          <AuthStepIcon>
            <ShieldCheck />
          </AuthStepIcon>
          <h1>Verify your email</h1>
          <p className="text-sm text-muted-foreground">
            Enter the six-digit code from your email to verify your account.
          </p>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (verify.isPending || resend.isPending) return;
          setError("");
          setNotice("");
          verify.mutate({ email, otp });
        }}
      >
        <AppInput
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          spellCheck={false}
          prefixIcon={<Mail className="size-4" aria-hidden="true" />}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <AppInput
          label="Verification code"
          name="otp"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          pattern="[0-9]{6}"
          className="font-mono tracking-[0.25em]"
          required
          value={otp}
          onChange={(event) => setOtp(event.target.value)}
          error={error}
        />
        {notice && <p role="status">{notice}</p>}
        <AppButton
          type="submit"
          isLoading={verify.isPending}
          disabled={resend.isPending}
        >
          {verify.isPending ? "Verifying email…" : "Verify email"}
        </AppButton>
        <AppButton
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={!email || verify.isPending}
          isLoading={resend.isPending}
          onClick={() => {
            setError("");
            setNotice("");
            resend.mutate(email);
          }}
        >
          Resend code
        </AppButton>
      </form>
    </AuthCard>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<AppSpinner label="Loading email verification" />}>
      <VerificationForm />
    </Suspense>
  );
}
