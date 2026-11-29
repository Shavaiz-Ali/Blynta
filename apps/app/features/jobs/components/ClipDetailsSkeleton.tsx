import { AppSkeleton } from "@blynta/ui";
import styles from "./clip-detail/ClipDetails.module.css";

export function ClipDetailsSkeleton() {
  return (
    <div data-workspace-clip="" className={styles.page} role="status">
      <span className="sr-only">Loading clip details</span>
      <div className={styles.toolbar} aria-hidden="true">
        <div className={styles.identity}>
          <AppSkeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 space-y-1.5">
            <AppSkeleton className="h-4 w-40 max-w-full" />
            <AppSkeleton className="h-3 w-20" />
          </div>
        </div>
        <div className={styles.actions}>
          <AppSkeleton className="h-9 w-24 rounded-xl" />
          <AppSkeleton className="h-9 w-24 rounded-xl" />
          <AppSkeleton className="size-9 rounded-xl" />
        </div>
      </div>
      <div aria-hidden="true">
        <div className={styles.mainGrid}>
          <AppSkeleton className={styles.stage} />
          <div
            className={`workspace-glass-panel ${styles.panel} ${styles.overview}`}
          >
            <AppSkeleton className="h-6 w-3/5 rounded-full" />
            <AppSkeleton className="h-9 w-4/5" />
            <AppSkeleton className="h-4 w-2/3" />
            <AppSkeleton className="h-14 w-full rounded-xl" />
            <AppSkeleton className="h-9 w-36 rounded-lg" />
          </div>
        </div>
        <div className={styles.supportGrid}>
          {["insight", "publishing"].map((section) => (
            <div
              key={section}
              className={`workspace-glass-panel ${styles.panel} space-y-4`}
            >
              <AppSkeleton className="h-5 w-2/5" />
              <AppSkeleton className="h-4 w-4/5" />
              <AppSkeleton className="h-24 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
