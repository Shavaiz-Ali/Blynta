"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface AuthCardProps {
  children: React.ReactNode;
  className?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
}

function AuthCard({ children, className, header, footer }: AuthCardProps) {
  return (
    <div className={cn("w-full space-y-6", className)}>
      {header && <div className="space-y-2 text-center">{header}</div>}
      {children}
      {footer && <div className="text-center">{footer}</div>}
    </div>
  );
}

function AuthLoginFooter({ prompt = "Back to" }: { prompt?: string }) {
  return (
    <p className="text-sm text-muted-foreground">
      {prompt}{" "}
      <Link
        href="/login"
        className="font-semibold text-primary underline-offset-4 hover:underline"
      >
        Log in
      </Link>
    </p>
  );
}

export { AuthCard, AuthLoginFooter };
