"use client";

import * as React from "react";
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
      <div className="space-y-6">
        {header && <div className="space-y-1.5 text-left">{header}</div>}
        {children}
      </div>
      {footer && <div className="border-t pt-4">{footer}</div>}
    </div>
  );
}

export { AuthCard };
