"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AuthCardProps {
  children: React.ReactNode;
  className?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  backToSignIn?: boolean;
}

function AuthCard({
  children,
  className,
  header,
  footer,
  backToSignIn,
}: AuthCardProps) {
  return (
    <div className={cn("w-full space-y-6", className)}>
      <div className="space-y-6">
        {backToSignIn && (
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to sign in
          </Link>
        )}
        {header && <div className="space-y-1.5 text-left">{header}</div>}
        {children}
      </div>
      {footer && <div className="text-center">{footer}</div>}
    </div>
  );
}

function AuthStepIcon({ children }: { children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="mb-4 grid size-12 place-items-center rounded-lg bg-primary/10 text-primary [&>svg]:size-5"
    >
      {children}
    </div>
  );
}

export { AuthCard, AuthStepIcon };
