"use client";

import * as React from "react";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppInput, AppButton, AppCheckbox, AppDialog } from "@blynta/ui";
import { LockKeyhole, Mail, UserRound } from "lucide-react";
import { PasswordRequirements } from "./PasswordRequirements";
import {
  registerSchema,
  type RegisterInput,
} from "@/lib/validators/auth.schema";

export type { RegisterInput as SignupFormValues };

export interface SignupFormProps {
  onSubmit?: SubmitHandler<RegisterInput>;
  isSubmitting?: boolean;
  className?: string;
}

function SignupForm({
  onSubmit,
  isSubmitting = false,
  className,
}: SignupFormProps) {
  const [termsOpen, setTermsOpen] = React.useState(false);
  const passwordRequirementsId = React.useId();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting: rhfSubmitting, errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      acceptedTerms: false,
    },
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const showLoading = isSubmitting || rhfSubmitting;

  const submitFn: SubmitHandler<RegisterInput> = (values, event) => {
    if (onSubmit) return onSubmit(values, event as never);
    throw new Error("Signup handler is required");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!showLoading) void handleSubmit(submitFn)(e);
      }}
      className={`flex flex-col gap-4${className ? ` ${className}` : ""}`}
      noValidate
    >
      <Controller
        name="name"
        control={control}
        render={({ field }) => (
          <AppInput
            {...field}
            label="Full name"
            type="text"
            placeholder="Enter your full name"
            autoComplete="name"
            prefixIcon={<UserRound className="size-4" aria-hidden="true" />}
            required
            error={errors.name?.message}
          />
        )}
      />

      <Controller
        name="email"
        control={control}
        render={({ field }) => (
          <AppInput
            {...field}
            label="Email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            spellCheck={false}
            prefixIcon={<Mail className="size-4" aria-hidden="true" />}
            required
            error={errors.email?.message}
          />
        )}
      />

      <Controller
        name="password"
        control={control}
        render={({ field }) => (
          <div>
            <AppInput
              {...field}
              label="Password"
              type="password"
              placeholder="Create a password"
              autoComplete="new-password"
              prefixIcon={<LockKeyhole className="size-4" aria-hidden="true" />}
              aria-describedby={passwordRequirementsId}
              required
              error={errors.password?.message}
            />
            <PasswordRequirements
              id={passwordRequirementsId}
              password={field.value}
            />
          </div>
        )}
      />

      <Controller
        name="acceptedTerms"
        control={control}
        render={({ field }) => (
          <div className="flex flex-col gap-1.5 pt-1">
            <AppCheckbox
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-invalid={!!errors.acceptedTerms}
              aria-describedby={
                errors.acceptedTerms ? "signup-terms-error" : undefined
              }
              label={
                <span className="text-xs text-muted-foreground select-none">
                  I accept the{" "}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setTermsOpen(true);
                    }}
                    className="font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
                  >
                    Terms and Conditions
                  </button>
                </span>
              }
            />
            {errors.acceptedTerms?.message && (
              <p
                id="signup-terms-error"
                className="text-xs text-destructive"
                role="alert"
              >
                {errors.acceptedTerms.message}
              </p>
            )}
          </div>
        )}
      />

      <div className="mt-2">
        <AppButton
          type="submit"
          size="lg"
          className="h-11 w-full font-semibold"
          isLoading={showLoading}
        >
          {showLoading ? "Creating account…" : "Sign up"}
        </AppButton>
      </div>

      <AppDialog
        open={termsOpen}
        onOpenChange={setTermsOpen}
        title="Terms and Conditions"
        description="Please read and accept our Terms and Conditions to continue."
        size="2xl"
        bodyClassName="max-h-[60vh] space-y-5 text-sm text-muted-foreground leading-relaxed pr-6"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTermsOpen(false)}
            >
              Close
            </AppButton>
            <AppButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                setValue("acceptedTerms", true, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                setTermsOpen(false);
              }}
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
    </form>
  );
}

export { SignupForm };
