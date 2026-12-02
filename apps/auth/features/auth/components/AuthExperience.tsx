import type { ReactNode } from "react";
import Image from "next/image";
import { AppAuthShowcaseLayout } from "@blynta/ui/components/AppAuthShowcaseLayout";
import styles from "./AuthExperience.module.css";

export function AuthExperience({ children }: { children: ReactNode }) {
  return (
    <AppAuthShowcaseLayout
      brand={
        <span className={styles.brand}>
          <span className={styles.mark} aria-hidden="true" />
          Blynta
        </span>
      }
      content={
        <>
          <div className={styles.photo}>
            <Image
              src="/auth-editing-workspace.webp"
              alt=""
              fill
              sizes="(min-width: 768px) 44vw, 1px"
              className="object-cover object-center"
            />
          </div>
          <div className={styles.message}>
            <p className={styles.headline}>
              Turn your videos into <strong>standout content.</strong>
            </p>
            <p className={styles.description}>
              Clip, caption, edit, and publish with AI — all in one creative
              workspace.
            </p>
          </div>
        </>
      }
    >
      {children}
    </AppAuthShowcaseLayout>
  );
}
