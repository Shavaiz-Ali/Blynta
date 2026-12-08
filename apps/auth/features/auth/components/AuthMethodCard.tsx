"use client";

import { useRef, useState, type ReactNode } from "react";
import { signIn } from "next-auth/react";
import { ArrowLeft, Mail } from "lucide-react";
import { AppButton } from "@blynta/ui";
import type { AuthProvider } from "../types";
import { useEnabledProviders } from "../queries";
import { AuthCard } from "./AuthCard";
import { AuthDivider } from "./AuthDivider";
import { SocialLoginButtons } from "./SocialLoginButtons";

type SocialProvider = "google" | "facebook";

export function AuthMethodCard({
  title,
  description,
  emailDescription,
  redirectTo,
  footer,
  notice,
  emailPending,
  enabledProviders,
  children,
}: {
  title: string;
  description: string;
  emailDescription: string;
  redirectTo: string;
  footer: ReactNode;
  notice?: string;
  emailPending?: boolean;
  enabledProviders?: AuthProvider[];
  children: ReactNode;
}) {
  const [emailMode, setEmailMode] = useState(false);
  const [emailVisited, setEmailVisited] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef(false);
  const [socialLoading, setSocialLoading] = useState<SocialProvider | null>(
    null,
  );
  const [error, setError] = useState("");
  const { data: providers, isLoading } = useEnabledProviders({
    initialData: enabledProviders,
  });
  const available = providers ?? [];
  const hasSocial =
    available.includes("google") || available.includes("facebook");

  function selectMethod(email: boolean) {
    if (email) setEmailVisited(true);
    setEmailMode(email);
    setError("");
    heading.current?.focus();
  }

  async function connect(provider: SocialProvider) {
    if (pending.current) return;
    pending.current = true;
    setSocialLoading(provider);
    setError("");
    try {
      await signIn(provider, { redirectTo });
    } catch {
      setError(
        "We couldn’t connect to the sign-in provider. Please try again.",
      );
      pending.current = false;
      setSocialLoading(null);
    }
  }

  return (
    <AuthCard
      className="relative"
      header={
        <>
          {emailMode && (
            <AppButton
              variant="ghost"
              size="icon"
              className="absolute start-0 -top-16"
              aria-label="Back to sign-in methods"
              icon={<ArrowLeft aria-hidden="true" />}
              onClick={() => selectMethod(false)}
              disabled={emailPending}
            />
          )}
          <h1 ref={heading} tabIndex={-1} className="outline-none">
            {title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {emailMode ? emailDescription : description}
          </p>
        </>
      }
      footer={footer}
    >
      {(error || notice) && (
        <p role="alert" className="text-sm text-destructive">
          {error || notice}
        </p>
      )}
      {emailVisited && <div hidden={!emailMode}>{children}</div>}
      {!emailMode && (
        <div className="grid gap-5">
          <SocialLoginButtons
            enabledProviders={available}
            isLoading={isLoading}
            onGoogleClick={() => void connect("google")}
            onFacebookClick={() => void connect("facebook")}
            googleLoading={socialLoading === "google"}
            facebookLoading={socialLoading === "facebook"}
          />
          {(hasSocial || isLoading) && <AuthDivider text="or" />}
          <AppButton
            size="lg"
            className="w-full font-semibold"
            icon={<Mail aria-hidden="true" />}
            disabled={!!socialLoading}
            onClick={() => selectMethod(true)}
          >
            Continue with Email
          </AppButton>
        </div>
      )}
    </AuthCard>
  );
}
