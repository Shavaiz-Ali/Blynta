"use client";

import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { AppButton } from "@blynta/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageContent } from "@/components/layout/PageContent";
import { productionTools } from "@/features/production/ToolPage";
import { RecentWork } from "@/features/production/WorkHistory";

export function DashboardHome() {
  const tools = Object.values(productionTools);
  return (
    <PageContent>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Home</h1>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <AppButton className="h-10" icon={<Plus className="size-4" />}>
                New task
              </AppButton>
            }
          />
          <DropdownMenuContent align="end" className="w-52">
            {tools.map(({ title, href, icon: Icon }) => (
              <DropdownMenuItem key={href} render={<Link href={href} />}>
                <Icon className="size-4" aria-hidden="true" /> {title}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <section aria-labelledby="tools-heading">
        <h2 id="tools-heading" className="sr-only">
          Production tools
        </h2>
        <ul className="grid divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
          {tools.map(
            ({ title, icon: Icon, output, href, unavailable }, index) => (
              <li
                key={href}
                className={index < 2 ? "sm:border-b xl:border-b-0" : undefined}
              >
                <Link
                  href={href}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-offset-[-3px]"
                >
                  <Icon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{title}</span>
                    <span
                      className={
                        unavailable
                          ? "mt-0.5 block text-xs text-warning"
                          : "mt-0.5 block text-xs text-muted-foreground"
                      }
                    >
                      {output}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ),
          )}
        </ul>
      </section>
      <RecentWork />
    </PageContent>
  );
}
