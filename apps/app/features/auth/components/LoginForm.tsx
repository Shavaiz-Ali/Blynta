"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "@blynta/auth/react";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppInput, AppButton, AppDialog } from "@blynta/ui";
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
}

function LoginForm({
  showForgotPassword = true,
  className,
  enabledProviders,
}: LoginFormProps) {
  const router = useRouter();
  const [termsOpen, setTermsOpen] = React.useState(false);

  const { data: fetchedProviders, isLoading: providersLoading } =
    useEnabledProviders({
      initialData: enabledProviders,
    });

  const {
    control,
    handleSubmit,
    formState: { isSubmitting, errors, isDirty },
    setError,
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const [socialLoading, setSocialLoading] = React.useState<
    "facebook" | "google" | null
  >(null);

  // ------------------------------------------------------------------
  // Social login — full-page OAuth redirect (no redirect:false needed)
  // ------------------------------------------------------------------
  async function handleSocial(provider: "facebook" | "google") {
    setSocialLoading(provider);
    toast.info(
      `Connecting to ${provider.charAt(0).toUpperCase() + provider.slice(1)}...`,
    );
    try {
      await signIn(provider); // Auth.js handles the redirect automatically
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
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      // Map Auth.js error codes to a user-friendly message shown on the
      // email field (the identity field — consistent with AppInput's pattern).
      setError("email", {
        type: "manual",
        message: "Invalid email or password. Please try again.",
      });
      toast.error("Invalid email or password. Please try again.");
      return;
    }

    toast.success("Signed in successfully! Redirecting...");
    router.push("/dashboard");
    router.refresh();
  };

  const activeProviders = fetchedProviders ??
    enabledProviders ?? ["google", "facebook"];
  const showSocialSection =
    providersLoading ||
    activeProviders.includes("google") ||
    activeProviders.includes("facebook");

  return (
    <div className={className}>
      {/* 1. Social Login Buttons at top (hidden when no social providers enabled) */}
      {showSocialSection && (
        <SocialLoginButtons
          onFacebookClick={() => handleSocial("facebook")}
          onGoogleClick={() => handleSocial("google")}
          facebookLoading={socialLoading === "facebook"}
          googleLoading={socialLoading === "google"}
          initialProviders={enabledProviders}
          isLoading={providersLoading && !enabledProviders}
        />
      )}

      {/* 2. Divider (only when both credential and social sections are shown) */}
      {showSocialSection && (
        <div className="my-5">
          <AuthDivider />
        </div>
      )}

      {/* 3. Credentials Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit(submitFn)(e);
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
              placeholder="m@example.com"
              autoComplete="email"
              required
              error={errors.email?.message}
              success={isDirty && !errors.email && field.value.length > 0}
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
                required
                error={errors.password?.message}
                success={isDirty && !errors.password && field.value.length > 0}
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

        <AppButton
          type="submit"
          size="lg"
          className="h-10 w-full mt-1 font-semibold shadow-md hover:shadow-lg transition-all"
          isLoading={isSubmitting}
        >
          Sign in
        </AppButton>

        <p className="text-center text-xs text-muted-foreground pt-1">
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

      <AppDialog
        open={termsOpen}
        onOpenChange={setTermsOpen}
        title="Terms and Conditions"
        description="Please read our Terms and Conditions for using Blynta."
        size="lg"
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
        <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-1 text-xs text-muted-foreground leading-relaxed">
          <section className="space-y-1">
            <h4 className="font-semibold text-foreground text-sm">
              1. Acceptance of Terms
            </h4>
            <p>
              By creating an account, accessing, or using Blynta (&quot;Service&quot;),
              you agree to be bound by these Terms and Conditions. If you do not
              agree, do not access or use our Service.
            </p>
          </section>

          <section className="space-y-1">
            <h4 className="font-semibold text-foreground text-sm">
              2. Description of Service
            </h4>
            <p>
              Blynta provides an AI-powered media processing platform that
              generates highlight clips, captions, and audio-visual enhancements
              from user-submitted videos.
            </p>
          </section>

          <section className="space-y-1">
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

          <section className="space-y-1">
            <h4 className="font-semibold text-foreground text-sm">
              4. Account Security & Billing
            </h4>
            <p>
              You are responsible for maintaining the confidentiality of your
              credentials. Subscription fees and credit usage are governed by our
              posted billing terms.
            </p>
          </section>

          <section className="space-y-1">
            <h4 className="font-semibold text-foreground text-sm">
              5. Limitation of Liability
            </h4>
            <p>
              Blynta is provided &quot;as is&quot; without warranties of any
              kind. Under no circumstances will Blynta be liable for any
              indirect, incidental, or consequential damages resulting from the
              use of our services.
            </p>
          </section>
        </div>
      </AppDialog>
    </div>
  );
}

export { LoginForm };
