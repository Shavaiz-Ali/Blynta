import type { ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";

export function AppAuthShowcaseLayout({
  brand,
  content,
  children,
}: {
  brand: ReactNode;
  content: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="identity-showcase grid min-h-dvh bg-card md:grid-cols-[minmax(0,44fr)_minmax(0,56fr)]">
      <aside className="relative isolate hidden overflow-hidden border-e border-border bg-background md:block">
        {content}
        <div className="absolute start-[clamp(1.75rem,4.5vw,5rem)] top-8">
          {brand}
        </div>
      </aside>
      <div className="relative flex min-w-0 flex-col px-6 py-6 sm:px-10 md:px-8 md:py-8">
        <header className="flex min-h-9 items-center justify-between gap-4 md:justify-end">
          <div className="md:hidden">{brand}</div>
          <ThemeToggle className="rounded-md" />
        </header>
        <main className="identity-showcase-form my-auto w-full max-w-[27rem] self-center py-9 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
