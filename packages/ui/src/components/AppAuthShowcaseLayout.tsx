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
    <div className="identity-showcase grid min-h-dvh bg-background md:grid-cols-[minmax(0,48fr)_minmax(0,52fr)]">
      <aside className="relative isolate hidden h-dvh self-start overflow-hidden md:sticky md:top-0 md:flex">
        <div className="relative mx-auto flex w-full max-w-[43rem] flex-col px-[clamp(2rem,4.5vw,5rem)] pt-[clamp(1.25rem,5vh,3.25rem)] pb-[clamp(1rem,4vh,2.75rem)]">
          <div>{brand}</div>
          {content}
        </div>
      </aside>
      <div className="relative flex min-w-0 flex-col px-6 py-6 sm:px-10 md:px-8 md:py-0">
        <header className="flex min-h-9 items-center justify-between gap-4 md:absolute md:end-6 md:top-6">
          <div className="md:hidden">{brand}</div>
          <ThemeToggle className="rounded-md" />
        </header>
        <main className="identity-showcase-form my-auto w-full max-w-[27rem] self-center py-8 md:py-14">
          {children}
        </main>
      </div>
    </div>
  );
}
