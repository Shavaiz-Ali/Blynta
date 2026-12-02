import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthExperience } from "@/features/auth/components/AuthExperience";

export const metadata: Metadata = {
  title: "Account | Blynta",
  description: "Sign in, create an account, or recover your password.",
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthExperience>{children}</AuthExperience>;
}
