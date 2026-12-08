"use client";

import * as React from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppButton, AppInput, AppRedirectStatus } from "@blynta/ui";
import { LockKeyhole, Mail } from "lucide-react";
import { AuthMethodCard } from "./AuthMethodCard";
import type { AuthProvider } from "@/features/auth/types";
import { loginSchema, type LoginInput } from "@/lib/validators/auth.schema";

export interface LoginFormProps {
  signupHref: string;
  notice?: string;
  className?: string;
  /** Enabled provider strings from GET /auth/providers (e.g. ["local","google","facebook"]) */
  enabledProviders?: AuthProvider[];
  /** Product logout stays on the central account UI until explicit continuation. */
  redirectTo?: string;
}

function LoginForm({
  signupHref,
  notice,
  className,
  enabledProviders,
  redirectTo = "/continue",
}: LoginFormProps) {
  const submission = React.useRef(false);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting, errors },
    setError,
    clearErrors,
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const [signedIn, setSignedIn] = React.useState(false);

  React.useEffect(() => {
    if (!signedIn) return;
    const timer = window.setTimeout(
      () => window.location.assign(redirectTo),
      1200,
    );
    return () => window.clearTimeout(timer);
  }, [signedIn, redirectTo]);

  const submitFn: SubmitHandler<LoginInput> = async ({ email, password }) => {
    clearErrors();
    let result;
    try {
      result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        redirectTo,
      });
    } catch {
      const message = "Unable to reach the sign-in service. Please try again.";
      setError("root.server", { type: "server", message });
      return;
    }
    if (!result || result.error) {
      const invalidCredentials =
        result?.error === "CredentialsSignin" &&
        (!result.code ||
          ["credentials", "invalid_credentials"].includes(result.code));
      const message = invalidCredentials
        ? "Invalid email or password. Please try again."
        : result?.code === "incorrect_email"
          ? "Email is incorrect."
          : result?.code === "incorrect_password"
            ? "Password is incorrect."
            : result?.code === "account_inactive"
              ? "This account is inactive. Please contact support."
              : result?.code === "password_sign_in_unavailable"
                ? "Password sign-in is unavailable. Use your connected sign-in provider."
                : result?.code === "rate_limited"
                  ? "Too many sign-in attempts. Wait a minute and try again."
                  : "Sign-in is temporarily unavailable. Please try again later.";
      const field =
        result?.code === "incorrect_email"
          ? "email"
          : result?.code === "incorrect_password"
            ? "password"
            : "root.server";
      setError(
        field,
        {
          type: "server",
          message,
        },
        { shouldFocus: true },
      );
      return;
    }

    setSignedIn(true);
  };

  return (
    <AuthMethodCard
      title="Log in to your account"
      description="Welcome back! Continue with your preferred method."
      emailDescription="Enter your email and password to continue."
      redirectTo={redirectTo}
      enabledProviders={enabledProviders}
      notice={notice}
      emailPending={isSubmitting || signedIn}
      footer={
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link
            href={signupHref}
            className="font-semibold text-primary hover:underline"
          >
            Sign up
          </Link>
        </p>
      }
    >
      {signedIn ? (
        <AppRedirectStatus
          message={
            redirectTo.startsWith("/login")
              ? "Returning to your account…"
              : "Opening your Blynta workspace…"
          }
        />
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (signedIn || isSubmitting || submission.current) return;
            submission.current = true;
            try {
              await handleSubmit(submitFn)(event);
            } finally {
              submission.current = false;
            }
          }}
          className={className ?? "flex flex-col gap-4"}
          noValidate
        >
          <Controller
            name="email"
            control={control}
            render={({ field }) => (
              <AppInput
                {...field}
                label="Email"
                type="email"
                placeholder="you@example.com"
                prefixIcon={<Mail className="size-4" aria-hidden="true" />}
                spellCheck={false}
                autoComplete="username"
                required
                error={errors.email?.message}
              />
            )}
          />

          <div className="flex flex-col gap-1.5">
            <Controller
              name="password"
              control={control}
              render={({ field }) => (
                <AppInput
                  {...field}
                  label="Password"
                  type="password"
                  prefixIcon={
                    <LockKeyhole className="size-4" aria-hidden="true" />
                  }
                  autoComplete="current-password"
                  required
                  error={errors.password?.message}
                />
              )}
            />
            <div className="flex justify-end pt-0.5">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline underline-offset-4"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          {errors.root?.server?.message && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.server.message}
            </p>
          )}

          <AppButton
            type="submit"
            size="lg"
            className="w-full"
            isLoading={isSubmitting}
            disabled={signedIn}
          >
            Log in
          </AppButton>
        </form>
      )}
    </AuthMethodCard>
  );
}

export { LoginForm };
