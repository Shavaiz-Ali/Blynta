import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Film } from "lucide-react";
import { ThemeToggle } from "@blynta/ui";

export const metadata: Metadata = {
  title: "Account | Blynta",
  description: "Sign in, create an account, or recover your password.",
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-card lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="flex min-w-0 flex-col px-6 py-6 sm:px-10 lg:px-[clamp(2.5rem,5vw,6rem)] lg:py-9">
        <header className="flex w-full max-w-[25rem] items-center justify-between gap-4 self-center">
          <div className="inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
              <Film className="size-4" aria-hidden="true" />
            </span>
            Blynta
          </div>
          <ThemeToggle className="rounded-md" />
        </header>
        <main className="identity-form my-auto w-full max-w-[25rem] self-center py-12 sm:py-16">
          {children}
        </main>
      </div>
      <aside
        className="hidden items-center justify-center border-l bg-background p-[clamp(2.5rem,5vw,6rem)] lg:flex"
        aria-hidden="true"
      >
        <div className="aspect-[3/2] w-full max-w-[60rem] rounded-lg border bg-muted bg-[url(/auth-contact-sheet.webp)] bg-cover bg-center" />
      </aside>
    </div>
  );
}
