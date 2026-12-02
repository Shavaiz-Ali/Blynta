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
          <div className={styles.message}>
            <p className={styles.headline}>AI video clipping for creators.</p>
            <p className={styles.description}>
              Turn long videos into engaging clips, add captions, and publish
              faster with AI.
            </p>
          </div>
          <div className={styles.illustration}>
            <Image
              src="/auth-editor-showcase.webp"
              alt=""
              fill
              sizes="(min-width: 1440px) 540px, (min-width: 768px) 40vw, 1px"
              className="object-contain"
            />
          </div>
        </>
      }
    >
      {children}
    </AppAuthShowcaseLayout>
  );
}
