import type { ReactNode } from "react";
import Link from "next/link";
import { Captions, FileText, Scissors, Video } from "lucide-react";
import { buttonVariants } from "@blynta/ui/primitives/button";
import { PageContent } from "@/components/layout/PageContent";
import { cn } from "@/lib/utils";

export function ToolLink({
  href,
  children,
  variant = "outline",
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "outline" | "default";
  className?: string;
}) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant }), "min-h-9 gap-2", className)}>
      {children}
    </Link>
  );
}

export const productionTools = {
  short: {
    title: "Short Clips",
    href: "/short-clips",
    description: "Turn the best moments from a video into vertical clips.",
    output: "Vertical MP4",
    unavailable: false,
    icon: Scissors,
  },
  long: {
    title: "Long Clips",
    href: "/long-clips",
    description:
      "Find longer segments and trim them in the source aspect ratio.",
    output: "Original aspect MP4",
    unavailable: false,
    icon: Video,
  },
  captions: {
    title: "Add Captions",
    href: "/captions",
    description: "Burn subtitles into a full-length video.",
    output: "Currently unavailable",
    unavailable: true,
    icon: Captions,
  },
  transcript: {
    title: "Transcription",
    href: "/transcription",
    description: "Turn spoken audio into a timestamped transcript.",
    output: "Currently unavailable",
    unavailable: true,
    icon: FileText,
  },
};

export function ToolPage({
  tool,
  actions,
  children,
}: {
  tool: keyof typeof productionTools;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { icon: Icon, title, description } = productionTools[tool];
  return (
    <PageContent>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-selected text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          </div>
        </div>
        {actions}
      </div>
      {children}
    </PageContent>
  );
}

export function ToolPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border bg-card">
      <h2 className="border-b px-4 py-3.5 text-sm font-semibold sm:px-6">
        {title}
      </h2>
      <div className="space-y-4 p-4 sm:p-6">{children}</div>
    </section>
  );
}
