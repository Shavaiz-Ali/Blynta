"use client";

import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppInput } from "@blynta/ui";
import { AppButton } from "@blynta/ui";
import { Mail } from "lucide-react";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/validators/auth.schema";

import { useForgotPassword } from "../queries";

export interface ForgotPasswordFormProps {
  onSubmit?: SubmitHandler<ForgotPasswordInput>;
  isSubmitting?: boolean;
  className?: string;
}

function ForgotPasswordForm({
  onSubmit,
  isSubmitting = false,
  className,
}: ForgotPasswordFormProps) {
  const {
    control,
    handleSubmit,
    formState: { isSubmitting: rhfSubmitting, errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const resetRequest = useForgotPassword();
  const showLoading = isSubmitting || rhfSubmitting || resetRequest.isPending;

  const submitFn: SubmitHandler<ForgotPasswordInput> = (values, event) => {
    if (onSubmit) return onSubmit(values, event);
    resetRequest.mutate(values);
  };

  if (resetRequest.isSuccess) {
    return (
      <div
        role="status"
        className="space-y-1 rounded-lg border border-border bg-background p-4"
      >
        <p className="font-semibold">Check your inbox</p>
        <p className="text-sm text-muted-foreground">
          If an account exists for that email, you’ll receive a password reset
          link.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!showLoading) void handleSubmit(submitFn)(e);
      }}
      className={`flex flex-col gap-5${className ? ` ${className}` : ""}`}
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
            autoComplete="email"
            spellCheck={false}
            prefixIcon={<Mail className="size-4" aria-hidden="true" />}
            required
            error={errors.email?.message}
          />
        )}
      />
      {resetRequest.isError && (
        <p role="alert" className="text-sm text-destructive">
          We couldn’t send a reset link right now. Please try again.
        </p>
      )}
      <AppButton
        type="submit"
        size="lg"
        className="h-11 w-full font-semibold"
        isLoading={showLoading}
        disabled={showLoading}
      >
        {showLoading ? "Sending reset link…" : "Send reset link"}
      </AppButton>
    </form>
  );
}

export { ForgotPasswordForm };
