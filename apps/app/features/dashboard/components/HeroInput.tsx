"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AppButton, AppDisclosure, AppInput, AppSelect } from "@blynta/ui";
import { toast } from "@blynta/ui/primitives/sonner";
import { ArrowRight, Clock3, Cpu, Link2 } from "lucide-react";
import type {
  Project,
  ProjectDuration,
  ProjectStyle,
} from "@blynta/api-client";
import { projectsApi } from "@/config/axiosClient";
import { creationInputId } from "@/components/layout/routes";
import { useAvailableEditingModels } from "@/features/ai-editor/models";
import {
  ModelSelector,
  modelSelectionError,
} from "@/features/ai-editor/ModelSelector";
import { useCurrentUser } from "@/features/auth/queries";
import { useStylePresets } from "@/features/jobs";
import { projectApproval } from "@/features/projects/approval";
import { durationOptions, projectHref } from "@/features/projects/presentation";
import { updateProject } from "@/features/projects/queries";
import { useProjectApproval } from "@/features/projects/use-project-approval";
import { generationSourceUrl } from "../generation-input";
import { ComposerPromptField } from "./ComposerPromptField";
import { GenerationConfirmation } from "./GenerationConfirmation";
import styles from "./DashboardHome.module.css";

const fallbackPresets = [
  { key: "default", label: "Simple", isPro: false },
  { key: "meme", label: "Meme / Funny", isPro: true },
  { key: "sad", label: "Emotional", isPro: true },
  { key: "motivational", label: "Motivational", isPro: true },
] as const;

const settingControl = `workspace-glass-control ${styles.settingControl}`;

export function HeroInput({
  initialDuration = "short",
  initialSourceUrl = "",
  reviewJobId,
  project,
  dashboard = false,
  active = true,
  onSuccess,
}: {
  initialDuration?: ProjectDuration;
  initialSourceUrl?: string;
  reviewJobId?: string;
  project?: Project;
  dashboard?: boolean;
  active?: boolean;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const cache = useQueryClient();
  const sourceRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [duration, setDuration] = useState(initialDuration);
  const [url, setUrl] = useState(project?.source.url ?? initialSourceUrl);
  const [instruction, setInstruction] = useState(
    project?.settings.instruction ?? "",
  );
  const [style, setStyle] = useState<ProjectStyle>(
    fallbackPresets.find(({ key }) => key === project?.settings.stylePreset)
      ?.key ?? "default",
  );
  const [model, setModel] = useState(project?.settings.modelId ?? "auto");
  const [sourceError, setSourceError] = useState<string>();
  const [settingError, setSettingError] = useState<string>();
  const short = duration === "short";
  const profile = useCurrentUser();
  const isPaid =
    profile.data?.plan === "pro" || profile.data?.plan === "business";
  const models = useAvailableEditingModels(
    "highlight_detection",
    short && active,
  );
  const presets = useStylePresets({ enabled: short && active });
  const approval = useProjectApproval({
    estimate: projectsApi.estimate,
    approve: projectApproval,
    submit: projectsApi.create,
    onSuccess: (created) => {
      void updateProject(cache, created);
      setUrl("");
      setInstruction("");
      setStyle("default");
      setModel("auto");
      toast.success("Project started.");
      onSuccess?.();
      router.push(projectHref(created.id));
    },
  });

  useEffect(() => {
    if (dashboard && active && window.location.hash === `#${creationInputId}`) {
      sourceRef.current?.focus();
    }
  }, [dashboard, active]);

  function change() {
    approval.invalidate();
    setSourceError(undefined);
    setSettingError(undefined);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || busy) return;
    let sourceUrl: string;
    try {
      sourceUrl = generationSourceUrl(url, duration);
    } catch (error) {
      setSourceError((error as Error).message);
      sourceRef.current?.focus();
      return;
    }
    setSourceError(undefined);
    if (short) {
      const modelIssue =
        model !== "auto" || models.data
          ? modelSelectionError(models.data, model)
          : undefined;
      if (modelIssue) {
        setSettingError(modelIssue);
        return;
      }
      if (style !== "default" && !isPaid) {
        setSettingError(
          "Choose Simple or upgrade to use this highlight style.",
        );
        return;
      }
    }
    setSettingError(undefined);
    const topic = instruction.trim() || undefined;
    const reviewId = project?.id ?? reviewJobId;
    const reviewSource = project?.source.url ?? initialSourceUrl;
    void approval.request(
      short
        ? {
            sourceUrl,
            durationRange: "short",
            settings: {
              stylePreset: style,
              modelId: model === "auto" ? undefined : model,
              instruction: isPaid ? topic : undefined,
            },
            reviewProjectId:
              reviewId && sourceUrl === reviewSource ? reviewId : undefined,
          }
        : {
            sourceUrl,
            durationRange: duration,
            settings: { instruction: topic },
          },
    );
  }

  const busy = approval.estimating || approval.submitting;
  const quote = approval.review?.quote;
  const styleOptions = fallbackPresets.map((preset) => {
    const option =
      presets.data?.find(({ key }) => key === preset.key) ?? preset;
    return {
      value: preset.key,
      label: option.label + (option.isPro && !isPaid ? " · Pro" : ""),
      disabled: option.isPro && !isPaid,
    };
  });

  return (
    <>
      <form
        onSubmit={submit}
        method="post"
        noValidate
        aria-label="Create Clips"
        className={styles.clipForm}
      >
        <div className={styles.fields}>
          <AppInput
            ref={sourceRef}
            id={dashboard ? creationInputId : undefined}
            name="sourceUrl"
            label="Source video link"
            labelClassName="sr-only"
            type="url"
            required
            autoComplete="url"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={url}
            onChange={(event) => {
              change();
              setUrl(event.target.value);
            }}
            disabled={busy}
            placeholder={
              short ? "Paste a YouTube link" : "Paste a YouTube or Vimeo link"
            }
            error={sourceError}
            wrapperClassName={styles.source}
            className={`workspace-glass-control ${styles.sourceControl}`}
            prefixIcon={
              <Link2 className={styles.sourceIcon} aria-hidden="true" />
            }
          />
          {short ? (
            <div className={styles.modelField}>
              <ModelSelector
                data={models.data}
                loading={models.isPending}
                error={models.isError && !models.data}
                selected={model}
                onChange={(value) => {
                  change();
                  setModel(value);
                }}
                disabled={busy}
                compact
                field
                valueLabel="AI model"
                triggerClassName={settingControl}
                prefixIcon={<Cpu aria-hidden="true" />}
              />
            </div>
          ) : (
            <div className={`${settingControl} ${styles.modelStatus}`}>
              <Cpu aria-hidden="true" />
              <span>
                <span className="block text-xs text-muted-foreground">
                  AI model
                </span>
                <span className="block font-medium">Automatic</span>
              </span>
            </div>
          )}
          <AppSelect
            name="durationRange"
            valueLabel="Clip duration"
            value={duration}
            onValueChange={(value) => {
              const option = durationOptions.find(
                (entry) => entry.value === value,
              );
              if (option) {
                change();
                setDuration(option.value);
              }
            }}
            disabled={busy || Boolean(project)}
            options={durationOptions}
            prefixIcon={<Clock3 aria-hidden="true" />}
            triggerClassName={settingControl}
          />
          <AppButton
            ref={submitRef}
            type="submit"
            className={styles.submit}
            isLoading={approval.estimating}
            disabled={busy}
            icon={<ArrowRight className="size-4" aria-hidden="true" />}
            iconPosition="right"
          >
            Review estimate
          </AppButton>
        </div>
        <AppDisclosure
          title="More settings"
          appearance="inline"
          defaultOpen={false}
          className={styles.inlineSettings}
          triggerClassName={styles.moreSettings}
          summary={
            <p className={styles.settingsSummary}>
              {short
                ? `9:16 vertical · Auto captions · ${styleOptions.find((option) => option.value === style)?.label ?? "Simple"}`
                : "Original aspect ratio · Captions at export"}
            </p>
          }
        >
          <div className={styles.settingsPanel}>
            {short && (
              <div className={styles.highlightField}>
                <AppSelect
                  name="stylePreset"
                  label="Highlight style"
                  value={style}
                  onValueChange={(value) => {
                    const preset = fallbackPresets.find(
                      ({ key }) => key === value,
                    );
                    if (preset) {
                      change();
                      setStyle(preset.key);
                    }
                  }}
                  disabled={busy}
                  triggerClassName={`workspace-glass-control ${styles.panelSelect}`}
                  options={styleOptions}
                />
              </div>
            )}
            {!short || isPaid ? (
              <ComposerPromptField
                value={instruction}
                onChange={(value) => {
                  change();
                  setInstruction(value);
                }}
                disabled={busy}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                Custom prompts are available on paid plans.
              </p>
            )}
            <AppButton
              type="button"
              variant="ghost"
              size="sm"
              className={styles.resetSettings}
              disabled={
                busy ||
                (!instruction &&
                  (!short || (style === "default" && model === "auto")))
              }
              onClick={() => {
                change();
                setInstruction("");
                if (short) {
                  setStyle("default");
                  setModel("auto");
                }
              }}
            >
              Reset defaults
            </AppButton>
          </div>
        </AppDisclosure>
        {(settingError || approval.estimateError) && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {settingError || approval.estimateError}
          </p>
        )}
      </form>

      <GenerationConfirmation
        mode={short ? "short" : "analysis"}
        estimate={
          active && quote
            ? { ...quote.billing, clipTargetMax: quote.clipTarget?.max }
            : undefined
        }
        available={quote?.billing.available ?? 0}
        enabled={!!quote?.billing.enabled && !approval.quoteExpired}
        busy={approval.submitting}
        checking={approval.checking}
        resuming={approval.review?.ambiguous}
        error={approval.submissionError}
        summary={quote?.source.title && <p>{quote.source.title}</p>}
        returnFocus={() => submitRef.current}
        onCancel={approval.dismiss}
        onApprove={() => void approval.confirm()}
      />
    </>
  );
}
