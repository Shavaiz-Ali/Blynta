"use client";

import Image from "next/image";
import Link from "next/link";
import { useSession } from "@blynta/auth/react";
import { AppButton } from "@blynta/ui";
import {
  Captions,
  ChevronRight,
  Download,
  Film,
  Mic,
  Play,
  Plus,
  Scissors,
} from "lucide-react";
import { newProjectHref } from "@/components/layout/routes";
import { useCurrentUser } from "@/features/auth/queries";
import { productionTools } from "@/features/production/ToolPage";
import { RecentWork } from "@/features/production/WorkHistory";
import illustration from "../../../public/workspace-editor.webp";
import { getFirstName } from "../utils";
import styles from "./DashboardHome.module.css";

const shortcuts = [
  { tool: "short", icon: Film, description: "Create vertical shorts" },
  { tool: "long", icon: Play, description: "Extract key segments" },
  {
    tool: "captions",
    icon: Captions,
    description: "Add subtitles to videos",
  },
  {
    tool: "transcript",
    icon: Mic,
    description: "Generate transcripts",
  },
] as const;

const capabilities = [
  { label: "Auto Clipping", icon: Scissors },
  { label: "Captioned Clips", icon: Captions },
  { label: "MP4 Export", icon: Download },
];

export function DashboardHome() {
  const { data: profile } = useCurrentUser();
  const { data: session } = useSession();
  const firstName = getFirstName(profile?.name || session?.user?.name || "");

  return (
    <div className="@container/home mx-auto w-full min-w-0 max-w-[100rem] px-4 pb-10 pt-3 xl:px-6">
      <section className={styles.hero} aria-labelledby="home-heading">
        <svg
          className={styles.wave}
          viewBox="0 0 920 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 100c94 0 121-73 218-73 100 0 92 45 192 44 85-1 113-36 202-30 88 6 103 43 178 34 51-6 71-40 130-48v73H0z" />
        </svg>
        <div className={styles.copy}>
          <p className="w-fit rounded-full bg-selected px-3 py-1.5 text-sm font-semibold text-sidebar-accent-foreground">
            Welcome back
            {firstName && (
              <>
                , <span className="text-foreground">{firstName}</span>
              </>
            )}
          </p>
          <h1 id="home-heading" className={styles.heading}>
            Turn Long Videos into{" "}
            <span className="block">
              <em>Viral</em> Short Clips
            </span>
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground @min-[55rem]/home:text-base">
            Create, edit and publish amazing clips with the power of AI.
          </p>
          <AppButton
            nativeButton={false}
            render={<Link href={newProjectHref} />}
            icon={<Plus className="size-5" aria-hidden="true" />}
            className="mt-5 h-11 w-fit rounded-lg px-5 font-semibold hover:bg-(--primary-hover)"
            contentClassName="pl-1.5"
          >
            New Project
          </AppButton>
        </div>
        <div className={styles.visual}>
          <Image
            src={illustration}
            alt=""
            sizes="(min-width: 1440px) 470px, (min-width: 1024px) 37vw, (min-width: 768px) 420px, 90vw"
            className={styles.illustration}
            loading="eager"
            fetchPriority="high"
          />
          <ul aria-label="Blynta capabilities" className={styles.capabilities}>
            {capabilities.map(({ label, icon: Icon }) => (
              <li key={label}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-(--home-short-surface) text-(--home-short-ink)">
                  <Icon className="size-[17px]" aria-hidden="true" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ul
        aria-label="Production tools"
        className="mt-4 grid grid-cols-2 gap-3 @min-[57rem]/home:grid-cols-4 @min-[57rem]/home:gap-4"
      >
        {shortcuts.map((shortcut) => {
          const { tool, icon: Icon, description } = shortcut;
          const { title, href, unavailable } = productionTools[tool];
          const detail = unavailable
            ? "New processing unavailable"
            : description;
          return (
            <li key={tool} className="min-w-0">
              <Link
                href={href}
                className="group grid h-full min-h-[5rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 rounded-xl border bg-card p-3 text-card-foreground transition-colors hover:border-primary/40 hover:bg-muted/40 @min-[32rem]/home:flex @min-[32rem]/home:gap-3"
              >
                <span
                  className={`${styles.shortcut} grid size-10 shrink-0 place-items-center rounded-xl bg-(--shortcut-surface) text-(--shortcut-ink) @min-[32rem]/home:size-12`}
                  data-tool={tool}
                >
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="col-span-2 row-start-2 min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-snug">
                    {title}
                  </span>
                  <span className="mt-1 block text-xs leading-snug text-muted-foreground @min-[65rem]/home:text-[0.8125rem]">
                    {detail}
                  </span>
                </span>
                <ChevronRight
                  className="col-start-2 row-start-1 size-4 shrink-0 group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      <RecentWork />
    </div>
  );
}
