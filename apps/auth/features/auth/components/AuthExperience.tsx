import type { ReactNode } from "react";
import { ThemeToggle } from "@blynta/ui/components/ThemeToggle";
import styles from "./AuthExperience.module.css";

export function AuthExperience({ children }: { children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <div className={styles.theme}>
        <ThemeToggle />
      </div>
      <main className={`${styles.content} identity-auth-content`}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden="true" />
          Blynta
        </div>
        {children}
      </main>
    </div>
  );
}
