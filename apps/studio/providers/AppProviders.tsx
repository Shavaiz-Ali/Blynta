"use client";
import { SessionProvider } from "@blynta/auth/react";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@blynta/ui/primitives/sonner";
import { QueryProvider } from "./QueryProvider";
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchInterval={60} refetchOnWindowFocus>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <QueryProvider>
          {children}
          <Toaster />
        </QueryProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
