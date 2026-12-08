"use client";

import { AppButton } from "@blynta/ui";
import { Skeleton } from "@/components/ui/skeleton";
import type { AuthProvider } from "@/features/auth/types";

export interface SocialLoginButtonsProps {
  onFacebookClick?: () => void;
  onGoogleClick?: () => void;
  facebookLoading?: boolean;
  googleLoading?: boolean;
  className?: string;
  enabledProviders: AuthProvider[];
  isLoading?: boolean;
}

export function SocialLoginButtonsSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div className={className ?? "grid gap-2.5"}>
      <div className="h-12 w-full rounded-lg bg-card/60 border border-border/80 flex items-center justify-center gap-2 shadow-xs motion-safe:animate-pulse">
        <Skeleton className="h-4 w-4 rounded-full bg-muted-foreground/20" />
        <Skeleton className="h-3.5 w-16 rounded-md bg-muted-foreground/20" />
      </div>
      <div className="h-12 w-full rounded-lg bg-card/60 border border-border/80 flex items-center justify-center gap-2 shadow-xs motion-safe:animate-pulse">
        <Skeleton className="h-4 w-4 rounded-full bg-muted-foreground/20" />
        <Skeleton className="h-3.5 w-14 rounded-md bg-muted-foreground/20" />
      </div>
    </div>
  );
}

function SocialLoginButtons({
  onFacebookClick,
  onGoogleClick,
  facebookLoading,
  googleLoading,
  className,
  enabledProviders,
  isLoading,
}: SocialLoginButtonsProps) {
  if (isLoading) return <SocialLoginButtonsSkeleton className={className} />;
  const effectiveProviders = enabledProviders;
  const showFacebook = effectiveProviders.includes("facebook");
  const showGoogle = effectiveProviders.includes("google");

  // If no social providers are enabled, render nothing
  if (!showFacebook && !showGoogle) return null;

  return (
    <div className={className ?? "grid gap-2.5"}>
      {showGoogle && (
        <AppButton
          variant="social"
          socialProvider="google"
          type="button"
          size="lg"
          className="min-h-11 rounded-lg bg-transparent shadow-none hover:bg-muted/60"
          disabled={facebookLoading}
          isLoading={googleLoading}
          onClick={onGoogleClick}
        >
          Continue with Google
        </AppButton>
      )}
      {showFacebook && (
        <AppButton
          variant="social"
          socialProvider="facebook"
          type="button"
          size="lg"
          className="min-h-11 rounded-lg bg-transparent shadow-none hover:bg-muted/60"
          disabled={googleLoading}
          isLoading={facebookLoading}
          onClick={onFacebookClick}
        >
          Continue with Facebook
        </AppButton>
      )}
    </div>
  );
}

export { SocialLoginButtons };
