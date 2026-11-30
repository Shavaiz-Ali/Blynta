"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Captions, FileText, Film } from "lucide-react";
import { AppButton, AppLinkButton } from "@blynta/ui";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@blynta/ui/primitives/tabs";
import { focusCreation } from "@/components/layout/routes";
import { CaptionSourcePreview } from "@/features/production/CaptionSourcePreview";
import {
  TranscriptSourcePicker,
  useTranscriptSource,
} from "@/features/production/TranscriptSourcePicker";
import { ProjectsList } from "@/features/projects/ProjectsList";
import type { ProjectDuration } from "@blynta/api-client";
import { HeroInput } from "./HeroInput";
import styles from "./DashboardHome.module.css";

const workflows = [
  { value: "clips", label: "Create Clips", icon: Film },
  { value: "captions", label: "Add Captions", icon: Captions },
  { value: "transcription", label: "Extract Transcription", icon: FileText },
] as const;

export type HomeWorkflow = (typeof workflows)[number]["value"];

function CaptionCreation({ active }: { active: boolean }) {
  return (
    <div className={styles.workflowFields}>
      <CaptionSourcePreview active={active} />
      <div className={styles.workflowActions}>
        <p>
          Full-video captioning is unavailable. Add captions when exporting a
          longer segment in Create Clips.
        </p>
        <AppLinkButton
          render={<Link href="/dashboard?duration=5-10#create-clips" />}
          role="link"
          icon={<ArrowRight aria-hidden="true" />}
          iconPosition="right"
          className={styles.submit}
        >
          Create Clips
        </AppLinkButton>
      </div>
    </div>
  );
}

function TranscriptionCreation({ active }: { active: boolean }) {
  const source = useTranscriptSource(undefined, active);
  return (
    <div className={styles.workflowFields}>
      <TranscriptSourcePicker
        source={source}
        inlineLabel
        triggerClassName={`workspace-glass-control ${styles.settingControl} ${styles.transcriptSource}`}
      />
      <div className={styles.workflowActions}>
        <p>
          Open a transcript from a processed Short Clips video. Standalone
          transcription is unavailable.
        </p>
        {source.id ? (
          <AppLinkButton
            render={
              <Link
                href={`/transcription?job=${encodeURIComponent(source.id)}`}
              />
            }
            role="link"
            icon={<ArrowRight aria-hidden="true" />}
            iconPosition="right"
            className={styles.submit}
          >
            View transcript
          </AppLinkButton>
        ) : (
          <AppButton className={styles.submit} disabled>
            View transcript
          </AppButton>
        )}
      </div>
    </div>
  );
}

export function DashboardHome({
  initialWorkflow = "clips",
  initialDuration = "short",
}: {
  initialWorkflow?: HomeWorkflow;
  initialDuration?: ProjectDuration;
}) {
  const [workflow, setWorkflow] = useState<HomeWorkflow>(initialWorkflow);

  function addSourceVideo() {
    setWorkflow("clips");
    requestAnimationFrame(focusCreation);
  }

  return (
    <div className={styles.home} data-workspace-dashboard="">
      <section
        aria-label="Video creation"
        className={`workspace-glass-panel ${styles.creation}`}
      >
        <Tabs
          value={workflow}
          onValueChange={(next) => {
            const selected = workflows.find(({ value }) => value === next);
            if (selected) setWorkflow(selected.value);
          }}
          className={styles.tabs}
        >
          <TabsList
            aria-label="Creation workflow"
            activateOnFocus={false}
            className={styles.tools}
          >
            {workflows.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className={`workspace-glass-control ${styles.tab}`}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="clips" keepMounted>
            <HeroInput
              dashboard
              initialDuration={initialDuration}
              active={workflow === "clips"}
            />
          </TabsContent>
          <TabsContent value="captions" keepMounted>
            <CaptionCreation active={workflow === "captions"} />
          </TabsContent>
          <TabsContent value="transcription" keepMounted>
            <TranscriptionCreation active={workflow === "transcription"} />
          </TabsContent>
        </Tabs>
      </section>
      <ProjectsList recent onCreate={addSourceVideo} />
    </div>
  );
}
