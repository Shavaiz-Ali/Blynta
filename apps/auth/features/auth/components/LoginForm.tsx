"use client";

import * as React from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { LockKeyhole, Mail } from "lucide-react";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppInput } from "@blynta/ui";
import { AppButton } from "@blynta/ui";
import { AppDialog, AppRedirectStatus } from "@blynta/ui";
import { AuthDivider } from "@/features/auth/components/AuthDivider";
import { SocialLoginButtons } from "@/features/auth/components/SocialLoginButtons";
import { useEnabledProviders } from "@/features/auth/queries";
import type { AuthProvider } from "@/features/auth/types";
import { loginSchema, type LoginInput } from "@/lib/validators/auth.schema";

import { toast } from "sonner";

export interface LoginFormProps {
  showForgotPassword?: boolean;
  className?: string;
  /** Enabled provider strings from GET /auth/providers (e.g. ["local","google","facebook"]) */
  enabledProviders?: AuthProvider[];
  /** Product logout stays on the central account UI until explicit continuation. */
  redirectTo?: string;
}

function LoginForm({
  showForgotPassword = true,
  className,
  enabledProviders,
  redirectTo = "/continue",
}: LoginFormProps) {
  const [termsOpen, setTermsOpen] = React.useState(false);
  const { data: fetchedProviders, isLoading: providersLoading } =
    useEnabledProviders({
      initialData: enabledProviders,
    });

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

  const [socialLoading, setSocialLoading] = React.useState<
    "facebook" | "google" | null
  >(null);
  const [signedIn, setSignedIn] = React.useState(false);

  React.useEffect(() => {
    if (!signedIn) return;
    const timer = window.setTimeout(
      () => window.location.assign(redirectTo),
      1200,
    );
    return () => window.clearTimeout(timer);
  }, [signedIn, redirectTo]);

  // ------------------------------------------------------------------
  // Social login — full-page OAuth redirect (no redirect:false needed)
  // ------------------------------------------------------------------
  async function handleSocial(provider: "facebook" | "google") {
    setSocialLoading(provider);
    toast.info(
      `Connecting to ${provider.charAt(0).toUpperCase() + provider.slice(1)}...`,
    );
    try {
      await signIn(provider, { redirectTo });
    } catch {
      // signIn() with OAuth redirects away; an error here is unexpected.
      toast.error(`Failed to connect to ${provider}. Please try again.`);
      setSocialLoading(null);
    }
  }

  // ------------------------------------------------------------------
  // Credentials login — redirect:false so we can handle errors in-page
  // ------------------------------------------------------------------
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
      toast.error(message);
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
      setError(field, {
        type: "server",
        message,
      });
      toast.error(message);
      return;
    }

    setSignedIn(true);
  };

  const activeProviders = fetchedProviders ?? enabledProviders ?? ["local"];
  const showSocialSection =
    providersLoading ||
    activeProviders.includes("google") ||
    activeProviders.includes("facebook");

  return (
    <div className={className}>
      <AppDialog
        open={signedIn}
        onOpenChange={() => {}}
        title="You're signed in"
        description="Welcome back. Your account is ready."
        size="sm"
        titleClassName="text-center"
        descriptionClassName="text-center"
        dismissible={false}
        showCloseButton={false}
      >
        <AppRedirectStatus
          message={
            redirectTo.startsWith("/login")
              ? "Returning to your account…"
              : "Opening your Blynta workspace…"
          }
        />
      </AppDialog>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!signedIn && !isSubmitting) void handleSubmit(submitFn)(e);
        }}
        className="flex flex-col gap-4"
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
              autoComplete="username"
              spellCheck={false}
              prefixIcon={<Mail className="size-4" aria-hidden="true" />}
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
                placeholder="Enter your password"
                autoComplete="current-password"
                prefixIcon={
                  <LockKeyhole className="size-4" aria-hidden="true" />
                }
                required
                error={errors.password?.message}
              />
            )}
          />
          {showForgotPassword && (
            <div className="flex justify-end pt-0.5">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline underline-offset-4"
              >
                Forgot password?
              </Link>
            </div>
          )}
        </div>

        {errors.root?.server?.message && (
          <p role="alert" className="text-sm text-destructive">
            {errors.root.server.message}
          </p>
        )}

        <AppButton
          type="submit"
          size="lg"
          className="mt-1 h-11 w-full font-semibold"
          isLoading={isSubmitting}
          disabled={signedIn}
        >
          {isSubmitting ? "Signing in…" : "Sign in"}
        </AppButton>

        <p className="text-xs text-muted-foreground">
          By signing in, you agree to our{" "}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setTermsOpen(true);
            }}
            className="font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
          >
            Terms and Conditions
          </button>
        </p>
      </form>
      {showSocialSection && (
        <div className="mt-5 space-y-4">
          <AuthDivider />
          <SocialLoginButtons
            onFacebookClick={() => handleSocial("facebook")}
            onGoogleClick={() => handleSocial("google")}
            facebookLoading={socialLoading === "facebook"}
            googleLoading={socialLoading === "google"}
            initialProviders={enabledProviders}
            isLoading={providersLoading && !enabledProviders}
          />
        </div>
      )}

      <AppDialog
        open={termsOpen}
        onOpenChange={setTermsOpen}
        title="Terms and Conditions"
        description="Please read our Terms and Conditions for using Blynta."
        size="2xl"
        bodyClassName="max-h-[60vh] space-y-5 text-sm text-muted-foreground leading-relaxed pr-6"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <AppButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => setTermsOpen(false)}
            >
              Accept Terms & Conditions
            </AppButton>
          </div>
        }
      >
        <section className="space-y-1.5">
          <h4 className="font-semibold text-foreground text-sm">
            1. Acceptance of Terms
          </h4>
          <p>
            By creating an account, accessing, or using Blynta
            (&quot;Service&quot;), you agree to be bound by these Terms and
            Conditions. If you do not agree, do not access or use our Service.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="font-semibold text-foreground text-sm">
            2. Description of Service
          </h4>
          <p>
            Blynta provides an AI-powered media processing platform that
            generates highlight clips, captions, and audio-visual enhancements
            from user-submitted videos.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="font-semibold text-foreground text-sm">
            3. User Responsibilities & Content
          </h4>
          <p>
            You represent and warrant that you own or have obtained all
            necessary licenses, rights, and permissions to upload and process
            any media submitted to Blynta. You agree not to upload content that
            infringes upon third-party intellectual property or violates
            applicable laws.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="font-semibold text-foreground text-sm">
            4. Account Security & Billing
          </h4>
          <p>
            You are responsible for maintaining the confidentiality of your
            credentials. Subscription fees and credit usage are governed by our
            posted billing terms.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="font-semibold text-foreground text-sm">
            5. Limitation of Liability
          </h4>
          <p>
            Blynta is provided &quot;as is&quot; without warranties of any kind.
            Under no circumstances will Blynta be liable for any indirect,
            incidental, or consequential damages resulting from the use of our
            services.
          </p>
        </section>
      </AppDialog>
    </div>
  );
}

export { LoginForm };
