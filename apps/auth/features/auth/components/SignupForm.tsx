"use client";

import { useId, useRef } from "react";
import Link from "next/link";
import { Controller, useForm, type SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppButton, AppInput } from "@blynta/ui";
import { LockKeyhole, Mail } from "lucide-react";
import {
  registerSchema,
  type RegisterInput,
} from "@/lib/validators/auth.schema";
import { PasswordRequirements } from "./PasswordRequirements";

export type { RegisterInput as SignupFormValues };

export interface SignupFormProps {
  onSubmit: SubmitHandler<RegisterInput>;
  isSubmitting?: boolean;
  className?: string;
}

export function SignupForm({
  onSubmit,
  isSubmitting,
  className,
}: SignupFormProps) {
  const requirementsId = useId();
  const submission = useRef(false);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting: validating, errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });
  const busy = isSubmitting || validating;

  return (
    <form
      className={className ?? "flex flex-col gap-4"}
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || submission.current) return;
        submission.current = true;
        try {
          await handleSubmit(onSubmit)(event);
        } finally {
          submission.current = false;
        }
      }}
    >
      <Controller
        name="email"
        control={control}
        render={({ field }) => (
          <AppInput
            {...field}
            type="email"
            label="Email"
            placeholder="you@example.com"
            autoComplete="username"
            spellCheck={false}
            required
            prefixIcon={<Mail className="size-4" aria-hidden="true" />}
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
              type="password"
              label="Password"
              autoComplete="new-password"
              required
              aria-describedby={requirementsId}
              error={errors.password?.message}
              prefixIcon={<LockKeyhole className="size-4" aria-hidden="true" />}
            />
            <PasswordRequirements
              id={requirementsId}
              password={field.value}
              signup
            />
          </div>
        )}
      />
      <p className="text-xs text-muted-foreground">
        By signing up, you agree to the{" "}
        <Link
          href="/terms"
          target="_blank"
          rel="noopener"
          className="font-medium text-primary hover:underline"
        >
          Terms and Conditions
        </Link>
        .
      </p>
      <AppButton type="submit" size="lg" className="w-full" isLoading={busy}>
        Sign up
      </AppButton>
    </form>
  );
}
