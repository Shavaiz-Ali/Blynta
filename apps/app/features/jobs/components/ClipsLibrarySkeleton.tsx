"use client";

import { AppMediaCard, type ViewMode } from "@blynta/ui";
import { Skeleton } from "@blynta/ui/primitives/skeleton";
import { JobsSkeleton } from "@/features/dashboard/components/JobsSkeleton";
import { ProjectList } from "./LibraryProjectCard";
import styles from "./ClipsLibrary.module.css";

export function ClipsLibrarySkeleton({
  viewMode,
  label = "Loading projects",
}: {
  viewMode: ViewMode | null;
  label?: string;
}) {
  if (viewMode === null)
    return <JobsSkeleton viewMode={null} showHeader={false} />;
  if (viewMode === "list") return <ProjectList projects={[]} loading />;

  return (
    <div className={styles.grid} role="status" aria-label={label}>
      {Array.from({ length: 6 }, (_, index) => (
        <AppMediaCard
          key={index}
          className={"workspace-glass-card " + styles.card}
          aria-hidden="true"
        >
          <Skeleton className={styles.thumbnail + " rounded-none"} />
          <div className={styles.cardBody}>
            <div className={styles.cardHeading}>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="size-8" />
            </div>
            <Skeleton className="h-4 w-2/5" />
            <div className={styles.cardFooter}>
              <Skeleton className="h-6 w-24" />
              <Skeleton className="ml-auto h-4 w-24" />
            </div>
          </div>
        </AppMediaCard>
      ))}
    </div>
  );
}
