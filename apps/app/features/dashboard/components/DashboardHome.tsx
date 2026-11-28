"use client";

import Link from "next/link";
import { Captions, FileText, Film } from "lucide-react";
import { focusCreation } from "@/components/layout/routes";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { productionTools } from "@/features/production/ToolPage";
import { RecentWork } from "@/features/production/WorkHistory";
import { HeroInput } from "./HeroInput";
import styles from "./DashboardHome.module.css";

export function DashboardHome() {
  return (
    <div className={styles.home} data-workspace-dashboard="">
      <section aria-labelledby="home-heading">
        <div className={styles.headingRow}>
          <div>
            <p className={styles.eyebrow}>Creative Workspace</p>
            <h1 id="home-heading" className={styles.heading}>
              Your <br />
              Video <em>Studio.</em>
            </h1>
          </div>
          <nav
            aria-label="Creation tools"
            className={`workspace-glass-panel ${styles.tools}`}
          >
            <button
              type="button"
              className={styles.activeTool}
              aria-current="true"
              onClick={focusCreation}
            >
              <Film aria-hidden="true" /> Video to Clips
            </button>
            <Tooltip>
              <TooltipTrigger
                render={<Link href={productionTools.captions.href} />}
                className="workspace-glass-control"
              >
                <Captions aria-hidden="true" /> Add Captions
              </TooltipTrigger>
              <TooltipContent>
                Full-video caption processing is currently unavailable.
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={<Link href={productionTools.transcript.href} />}
                className="workspace-glass-control"
              >
                <FileText aria-hidden="true" /> Transcribe
              </TooltipTrigger>
              <TooltipContent>
                New transcript generation is currently unavailable.
              </TooltipContent>
            </Tooltip>
          </nav>
        </div>
        <HeroInput dashboard />
      </section>
      <RecentWork />
    </div>
  );
}
