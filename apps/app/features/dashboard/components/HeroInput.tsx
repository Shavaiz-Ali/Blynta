"use client";

import * as React from "react";
import { useAvailableEditingModels } from "@/features/ai-editor/models";
import {
  ModelSelector,
  modelSelectionError,
} from "@/features/ai-editor/ModelSelector";
import Link from "next/link";
import { toast } from "@blynta/ui/primitives/sonner";
import {
  AppButton,
  AppDialog,
  AppInput,
  AppDisclosure,
  AppMediaComposer,
  AppSkeleton,
  AppSelect,
  AppTextarea,
} from "@blynta/ui";
import { Clock3, Cpu, History, Link2, CircleHelp } from "lucide-react";
import { PageHeading } from "@/components/layout/PageHeading";
import { creationInputId } from "@/components/layout/routes";
import { LongClipSettings } from "@/features/production/LongClipSettings";
import { useLongClipDraft } from "@/features/production/use-long-clip-draft";
import {
  SourcePlatform,
  useCreateJob,
  useStylePresets,
  type StylePresetInfo,
} from "@/features/jobs";
import { useCurrentUser } from "@/features/auth/queries";
import { ArrowRightIcon, SlidersIcon } from "../icons";
import { useCreditBalance } from "@/features/billing/queries";
import { ApiError, axiosClient } from "@/config/axiosClient";
import { LONG_CLIP_DURATION_RANGES, type CreditEstimate } from "@blynta/types";
import { useRouter } from "next/navigation";
import { HowCreditsWork } from "@/features/billing/components/HowCreditsWork";
import { generationSourceUrl } from "../generation-input";
import { GenerationConfirmation } from "./GenerationConfirmation";
import { ComposerPromptField } from "./ComposerPromptField";
import styles from "./DashboardHome.module.css";

const CLIP_FORMATS = [
  { value: "short", label: "Short Clips" },
  { value: "long", label: "Long Clips" },
];

const DASHBOARD_DURATIONS = [
  {
    value: "short",
    label: "Under 1 minute",
    description: "Create vertical clips",
  },
  ...LONG_CLIP_DURATION_RANGES.map((value) => ({
    value,
    label: value.replace("-", "–") + " minutes",
    description: "Find longer segments in the source format",
  })),
];

const ASPECT_RATIO_OPTIONS = [
  { value: "9:16", label: "9:16 — Vertical" },
  { value: "16:9", label: "16:9 — Landscape" },
  { value: "1:1", label: "1:1 — Square" },
  { value: "4:5", label: "4:5 — Portrait" },
  { value: "original", label: "Original aspect ratio" },
] as const;

type AspectRatio = (typeof ASPECT_RATIO_OPTIONS)[number]["value"];
const DEFAULT_ASPECT_RATIOS: Record<"short" | "long", AspectRatio> = {
  short: "9:16",
  long: "original",
};

function authorizationValues(estimate: CreditEstimate) {
  return JSON.stringify([
    estimate.sourceSeconds,
    estimate.maxOutputSeconds,
    estimate.totalCredits,
    estimate.pricingVersion,
    estimate.sourceCredits,
    estimate.renderCredits,
    estimate.clipTargetMin,
    estimate.clipTargetMax,
  ]);
}

/* -------------------------------------------------------------------------- */
/*                      AI Model options (matches backend)                   */
/* -------------------------------------------------------------------------- */

const PRESETS_FALLBACK: StylePresetInfo[] = [
  { key: "default", label: "Simple", isPro: false },
  { key: "meme", label: "Meme / Funny", isPro: true },
  { key: "sad", label: "Emotional", isPro: true },
  { key: "motivational", label: "Motivational", isPro: true },
];

const PRESET_META: Record<string, { description: string }> = {
  default: {
    description:
      "Natural AI highlight detection with clean Montserrat subtitles",
  },
  meme: {
    description:
      "Prioritizes punchlines & twists with bold animated pop captions",
  },
  sad: {
    description:
      "Prioritizes heartfelt & sincere moments with elegant serif captions",
  },
  motivational: {
    description:
      "Prioritizes inspiring advice & high energy with dynamic captions",
  },
};

interface HeroInputProps {
  onSuccess?: () => void;
  initialSourceUrl?: string;
  reviewJobId?: string;
  initialMode?: "short" | "long";
  workspace?: boolean;
  dashboard?: boolean;
  active?: boolean;
}

export function HeroInput({
  onSuccess,
  initialSourceUrl = "",
  reviewJobId,
  initialMode = "short",
  workspace = false,
  dashboard = false,
  active = true,
}: HeroInputProps) {
  const [mode, setMode] = React.useState(initialMode);
  const [aspectRatioPreviews, setAspectRatioPreviews] = React.useState(
    DEFAULT_ASPECT_RATIOS,
  );
  const long = useLongClipDraft();
  const submitButton = React.useRef<HTMLButtonElement>(null);
  const sourceInput = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (dashboard && window.location.hash === `#${creationInputId}`) {
      sourceInput.current?.focus();
    }
  }, [dashboard]);
  const { data: profile } = useCurrentUser();
  const balance = useCreditBalance();
  const [creditsHelpOpen, setCreditsHelpOpen] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState<{
    body: Parameters<ReturnType<typeof useCreateJob>["mutate"]>[0];
    estimate: CreditEstimate;
  } | null>(null);
  const [estimating, setEstimating] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [confirmationError, setConfirmationError] = React.useState<string>();
  const [verifiedAvailable, setVerifiedAvailable] = React.useState<{
    available: number;
    prior: number;
  }>();
  const estimatingRef = React.useRef(false);
  const submittingRef = React.useRef(false);
  const operationRef = React.useRef<
    { signature: string; id: string } | undefined
  >(undefined);
  const { data: fetchedPresets } = useStylePresets();
  const router = useRouter();
  const isPaid = profile?.plan === "pro" || profile?.plan === "business";

  const presets = fetchedPresets?.length ? fetchedPresets : PRESETS_FALLBACK;

  const [url, setUrl] = React.useState(initialSourceUrl);
  const [stylePreset, setStylePreset] = React.useState<string>("default");
  const [fieldError, setFieldError] = React.useState<string | undefined>();

  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  const [customPrompt, setCustomPrompt] = React.useState("");
  const [aiModel, setAiModel] = React.useState<string>("auto");
  const models = useAvailableEditingModels("highlight_detection");

  const { mutate, isPending, reset } = useCreateJob({
    onSuccess: (data) => {
      submittingRef.current = false;
      setChecking(false);
      setConfirmationError(undefined);
      setConfirmation(null);
      operationRef.current = undefined;
      setUrl("");
      setStylePreset("default");
      setFieldError(undefined);
      setCustomPrompt("");
      setAiModel("auto");
      setAdvancedOpen(false);
      toast.success("Short Clips queued.");
      router.push(`/short-clips/${data._id || data.id}`);
      onSuccess?.();
    },
    onError: (err) => {
      submittingRef.current = false;
      setChecking(false);
      setConfirmationError(
        err instanceof Error
          ? err.message
          : "Couldn’t start generation. Try again.",
      );
    },
  });

  const shortMode = mode === "short";
  const busy = shortMode
    ? isPending || estimating || checking
    : long.review.estimating || long.review.submitting;
  const shortBlocked =
    !balance.data?.enabled ||
    !!balance.error ||
    !!modelSelectionError(models.data, aiModel);
  const canChangeMode = !busy && !confirmation && !long.review.quote;

  function changeDashboardDuration(value: string) {
    const range = LONG_CLIP_DURATION_RANGES.find(
      (duration) => duration === value,
    );
    if (range) {
      long.setDurationRange(range);
      setMode("long");
    } else if (value === "short") {
      setMode("short");
    } else {
      return;
    }
    setFieldError(undefined);
    long.review.resetEstimate();
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy || estimatingRef.current || submittingRef.current) return;
    let sourceUrl: string;
    try {
      sourceUrl = generationSourceUrl(url);
    } catch (error) {
      setFieldError(
        url.trim() ? (error as Error).message : "Paste a YouTube video link.",
      );
      sourceInput.current?.focus();
      return;
    }
    setFieldError(undefined);
    if (!shortMode) {
      long.review.request({
        sourceUrl,
        durationRange: long.durationRange,
        instruction: long.instruction.trim() || undefined,
      });
      return;
    }
    if (shortBlocked) return;
    if (presets.find((p) => p.key === stylePreset && p.isPro && !isPaid)) {
      setFieldError("This highlight style requires a paid plan.");
      return;
    }
    reset();

    const body: Parameters<typeof mutate>[0] = {
      sourceUrl,
      sourcePlatform: SourcePlatform.YOUTUBE,
      stylePreset,
    };

    if (isPaid && customPrompt.trim().length > 0) {
      body.customPrompt = customPrompt.trim();
    }
    if (isPaid && aiModel && aiModel !== "auto") {
      body.modelId = aiModel;
    }

    if (!balance.data) return;
    if (!balance.data.enabled) {
      setFieldError(
        "Usage-based billing is not active. New processing is temporarily unavailable.",
      );
      return;
    }
    estimatingRef.current = true;
    setEstimating(true);
    setConfirmationError(undefined);
    try {
      const estimate = (
        await axiosClient.post<CreditEstimate>("/jobs/estimate", {
          sourceUrl,
          ...(reviewJobId && sourceUrl === initialSourceUrl
            ? { reviewJobId }
            : {}),
        })
      ).data;
      setVerifiedAvailable(undefined);
      const signature = JSON.stringify([
        body,
        estimate.sourceSeconds,
        estimate.maxOutputSeconds,
        estimate.totalCredits,
        estimate.pricingVersion,
      ]);
      if (operationRef.current?.signature !== signature)
        operationRef.current = { signature, id: crypto.randomUUID() };
      setConfirmation({
        body: {
          ...body,
          operationId: operationRef.current.id,
          sourceSeconds: estimate.sourceSeconds,
          maxOutputSeconds: estimate.maxOutputSeconds,
          authorizedCredits: estimate.totalCredits,
          pricingVersion: estimate.pricingVersion,
        },
        estimate,
      });
    } catch (error) {
      setFieldError(
        typeof ApiError === "function" &&
          error instanceof ApiError &&
          error.status !== undefined
          ? error.message
          : "Couldn’t fetch an estimate. Check your video link and try again.",
      );
    } finally {
      estimatingRef.current = false;
      setEstimating(false);
    }
  }

  async function approveGeneration() {
    if (
      !confirmation ||
      submittingRef.current ||
      isPending ||
      !balance.data?.enabled ||
      balance.error ||
      confirmation.estimate.canProceed === false ||
      confirmation.estimate.totalCredits > balance.data.available
    )
      return;
    submittingRef.current = true;
    setChecking(true);
    setConfirmationError(undefined);
    let submitted = false;
    try {
      const latest = (
        await axiosClient.post<CreditEstimate>("/jobs/estimate", {
          sourceUrl: confirmation.body.sourceUrl,
          ...(reviewJobId && confirmation.body.sourceUrl === initialSourceUrl
            ? { reviewJobId }
            : {}),
        })
      ).data;
      if (latest.enabled === false) {
        setConfirmationError(
          "Processing is temporarily unavailable. Please try again later.",
        );
        return;
      }
      if (
        authorizationValues(latest) !==
        authorizationValues(confirmation.estimate)
      ) {
        setVerifiedAvailable({
          available: latest.available,
          prior: balance.data.available,
        });
        const id = crypto.randomUUID();
        operationRef.current = undefined;
        setConfirmation({
          estimate: latest,
          body: {
            ...confirmation.body,
            operationId: id,
            sourceSeconds: latest.sourceSeconds,
            maxOutputSeconds: latest.maxOutputSeconds,
            authorizedCredits: latest.totalCredits,
            pricingVersion: latest.pricingVersion,
          },
        });
        setConfirmationError(
          "Your estimate changed. Review the updated maximum before confirming again.",
        );
        return;
      }
      if (
        latest.totalCredits > latest.available ||
        latest.canProceed === false
      ) {
        setVerifiedAvailable({
          available: latest.available,
          prior: balance.data.available,
        });
        setConfirmation({ ...confirmation, estimate: latest });
        setConfirmationError(
          latest.totalCredits > latest.available
            ? "Your balance changed. Refresh your balance or view plans to add credits."
            : "Generation is unavailable. Check Billing & Plan for payment credits owed.",
        );
        void balance.refetch();
        return;
      }
      mutate(confirmation.body);
      submitted = true;
    } catch {
      setConfirmationError(
        "Couldn’t refresh the estimate. Try again before generating.",
      );
    } finally {
      setChecking(false);
      if (!submitted) submittingRef.current = false;
    }
  }

  const modelIssue = !models.isPending
    ? modelSelectionError(models.data, aiModel)
    : undefined;

  const presetsOptions = presets.map((preset) => ({
    value: preset.key,
    label: preset.label + (preset.isPro && !isPaid ? " · Pro" : ""),
    description: PRESET_META[preset.key]?.description,
    disabled: preset.isPro && !isPaid,
  }));
  const focusInstructions = isPaid ? (
    <div className="space-y-4">
      <label htmlFor="custom-focus-instructions" className="sr-only">
        Focus instructions
      </label>
      <AppTextarea
        id="custom-focus-instructions"
        rows={6}
        maxLength={2000}
        value={customPrompt}
        disabled={busy}
        onChange={(event) => setCustomPrompt(event.target.value)}
        placeholder="Focus on the funniest reactions and unexpected moments. Prefer clips that make sense without extra context. Avoid long introductions, repeated jokes, and quiet sections."
        className="min-h-40 resize-y text-sm leading-6"
      />
      <div className="flex flex-wrap gap-2">
        {[
          "Find surprising opinions and strong reactions.",
          "Prioritize educational moments with practical advice.",
          "Avoid introductions and repetitive sections.",
        ].map((example) => (
          <AppButton
            key={example}
            type="button"
            variant="outline"
            size="sm"
            contentClassName="whitespace-normal"
            className="h-auto py-2 text-left text-xs"
            onClick={() =>
              setCustomPrompt((prompt) =>
                (prompt.trim()
                  ? prompt.trim() + "\n" + example
                  : example
                ).slice(0, 2000),
              )
            }
          >
            {example}
          </AppButton>
        ))}
      </div>
      <p className="text-right text-xs tabular-nums text-muted-foreground">
        {customPrompt.length}/2000
      </p>
    </div>
  ) : (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Custom focus instructions are available on paid plans.
      </p>
      <Link
        href="/billing"
        className="text-sm font-medium text-primary underline"
      >
        View plans
      </Link>
    </div>
  );
  const presetLabel = presets.find(
    (preset) => preset.key === stylePreset,
  )?.label;
  const aspectRatio = aspectRatioPreviews[mode];
  const effectiveRatioLabel = shortMode
    ? "9:16 vertical"
    : "Original aspect ratio";
  const previewLabel =
    aspectRatio !== DEFAULT_ASPECT_RATIOS[mode]
      ? ASPECT_RATIO_OPTIONS.find((option) => option.value === aspectRatio)
          ?.label
      : undefined;

  function resetDashboardSettings() {
    setAspectRatioPreviews((previous) => ({
      ...previous,
      [mode]: DEFAULT_ASPECT_RATIOS[mode],
    }));
    if (shortMode) {
      setStylePreset("default");
      setAiModel("auto");
      setCustomPrompt("");
    } else {
      long.setInstruction("");
      long.review.resetEstimate();
    }
  }

  const dashboardSettings = (
    <AppDisclosure
      title="More settings"
      appearance="inline"
      defaultOpen={false}
      className={styles.inlineSettings}
      triggerClassName={styles.moreSettings}
      summary={
        <p className={styles.settingsSummary}>
          {[
            effectiveRatioLabel,
            shortMode ? "Auto captions" : "Captions at export",
            shortMode && presetLabel,
            previewLabel && `Preview: ${previewLabel}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      }
    >
      <div className={styles.settingsPanel}>
        <div className={styles.settingsColumns}>
          <section aria-labelledby="clipping-preferences">
            <h2 id="clipping-preferences" className={styles.settingsHeading}>
              Clipping preferences
            </h2>
            {shortMode && (
              <div className={styles.highlightField}>
                <AppSelect
                  label="Highlight style"
                  value={stylePreset}
                  onValueChange={setStylePreset}
                  triggerClassName={`workspace-glass-control ${styles.panelSelect}`}
                  disabled={busy}
                  options={presetsOptions}
                />
              </div>
            )}
            {shortMode && !isPaid ? (
              <div className={styles.instructionField}>
                <p className={styles.settingsLabel}>
                  Moments to include (optional)
                </p>
                <p className="text-xs text-muted-foreground">
                  Available on paid plans.
                </p>
                <Link
                  href="/billing"
                  className="w-fit text-xs font-medium text-primary underline"
                >
                  View plans
                </Link>
              </div>
            ) : (
              <ComposerPromptField
                key={mode}
                label={shortMode ? "Moments to include" : "Topic guidance"}
                value={shortMode ? customPrompt : long.instruction}
                onChange={shortMode ? setCustomPrompt : long.setInstruction}
                disabled={busy}
              />
            )}
          </section>
          <section
            className={styles.outputPreferences}
            aria-labelledby="output-preferences"
          >
            <h2 id="output-preferences" className={styles.settingsHeading}>
              Output preferences
            </h2>
            <AppSelect
              label="Aspect ratio"
              value={aspectRatio}
              onValueChange={(value) => {
                const option = ASPECT_RATIO_OPTIONS.find(
                  (option) => option.value === value,
                );
                if (option) {
                  setAspectRatioPreviews((previous) => ({
                    ...previous,
                    [mode]: option.value,
                  }));
                }
              }}
              disabled={busy}
              helperText={`Preview only. Generated clips use ${shortMode ? "9:16 vertical" : "the source aspect ratio"}.`}
              triggerClassName={`workspace-glass-control ${styles.panelSelect}`}
              options={ASPECT_RATIO_OPTIONS.map(({ value, label }) => ({
                value,
                label: (
                  <span className={styles.aspectOption}>
                    <span className={styles.aspectIconWrap} aria-hidden="true">
                      <span className={styles.aspectIcon} data-ratio={value} />
                    </span>
                    {label}
                  </span>
                ),
              }))}
            />
            <dl className={styles.outputList}>
              <div>
                <dt>Captions</dt>
                <dd>{shortMode ? "Automatic" : "Choose at export"}</dd>
              </div>
            </dl>
            {shortMode && (
              <p className={styles.outputNote}>
                Caption appearance follows the highlight style.
              </p>
            )}
          </section>
        </div>
        <div className={styles.settingsActions}>
          <AppButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={resetDashboardSettings}
          >
            Reset defaults
          </AppButton>
        </div>
      </div>
    </AppDisclosure>
  );
  const shortSettings = (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
      <AppSelect
        aria-label="Highlight style"
        label="Highlight style"
        labelClassName="text-muted-foreground"
        size="sm"
        value={stylePreset}
        onValueChange={setStylePreset}
        wrapperClassName="w-44 max-w-full"
        disabled={busy}
        contentClassName="min-w-56 max-w-[calc(100vw-2rem)]"
        options={presetsOptions}
      />
      <div className="flex min-w-0 flex-wrap items-start gap-1 pt-5">
        <AppDisclosure
          title="AI model"
          defaultOpen={false}
          className="mt-0 max-w-full"
          triggerClassName="w-fit min-h-8 text-muted-foreground"
        >
          <div className="w-52 max-w-full">
            <ModelSelector
              data={models.data}
              loading={models.isPending}
              error={models.isError}
              selected={aiModel}
              onChange={setAiModel}
              disabled={busy}
              compact
              field
            />
          </div>
        </AppDisclosure>
        <AppButton
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => setAdvancedOpen(true)}
          icon={<SlidersIcon className="size-4" />}
          aria-haspopup="dialog"
          className="min-h-8 text-muted-foreground"
        >
          {customPrompt ? "Edit focus instructions" : "Focus instructions"}
        </AppButton>
      </div>
    </div>
  );
  return (
    <div className="w-full">
      {workspace && (
        <PageHeading
          title={
            shortMode
              ? "Turn long videos into short clips"
              : "Find the best longer moments"
          }
          description={
            shortMode
              ? "Find the best moments in a video and turn them into vertical clips."
              : "Extract meaningful segments while preserving the original video format."
          }
          actions={
            !shortMode && (
              <AppButton
                variant="outline"
                nativeButton={false}
                render={<Link href="/job-history?tool=long" />}
                role="link"
                className="min-h-9"
                icon={<History className="size-4" aria-hidden="true" />}
              >
                Analysis history
              </AppButton>
            )
          }
        />
      )}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label={dashboard ? "Create clips" : undefined}
        className={workspace ? "mt-7 space-y-4 sm:mt-8" : "space-y-4"}
      >
        <AppMediaComposer
          className={
            dashboard ? "border-0 bg-transparent rounded-none" : undefined
          }
          fieldsClassName={dashboard ? styles.fields : undefined}
          settingsClassName={dashboard ? styles.settings : undefined}
          settings={
            dashboard ? (
              dashboardSettings
            ) : shortMode ? (
              shortSettings
            ) : (
              <LongClipSettings draft={long} disabled={busy} />
            )
          }
        >
          <AppInput
            id={dashboard ? creationInputId : undefined}
            ref={sourceInput}
            label="Source video link"
            labelClassName="sr-only"
            type="text"
            name="sourceUrl"
            inputMode="url"
            autoComplete="url"
            enterKeyHint="go"
            required
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setFieldError(undefined);
              long.review.resetEstimate();
            }}
            prefixIcon={
              <Link2
                className={dashboard ? styles.sourceIcon : "size-[18px]"}
                aria-hidden="true"
              />
            }
            helperText={
              dashboard ? undefined : "Use a YouTube link Blynta can access."
            }
            error={
              fieldError || (!shortMode ? long.review.estimateError : undefined)
            }
            placeholder="Paste a YouTube link"
            disabled={busy}
            size="lg"
            wrapperClassName={dashboard ? styles.source : undefined}
            className={
              dashboard
                ? `workspace-glass-control ${styles.sourceControl}`
                : "h-12 rounded-lg bg-background pl-10 text-base shadow-none placeholder:text-muted-foreground dark:bg-background"
            }
          />
          {dashboard && (
            <div className={styles.modelField}>
              {shortMode ? (
                <ModelSelector
                  data={models.data}
                  loading={models.isPending}
                  error={models.isError}
                  selected={aiModel}
                  onChange={setAiModel}
                  disabled={busy}
                  triggerClassName={`workspace-glass-control ${styles.settingControl}`}
                  prefixIcon={<Cpu aria-hidden="true" />}
                  valueLabel="AI model"
                  compact
                  field
                />
              ) : (
                <p
                  className={`workspace-glass-control ${styles.settingControl} ${styles.modelStatus}`}
                >
                  <Cpu aria-hidden="true" />
                  <span className="grid gap-0.5">
                    <span className="text-xs leading-tight text-muted-foreground">
                      AI model
                    </span>
                    <span className="font-medium leading-tight">Auto</span>
                  </span>
                </p>
              )}
            </div>
          )}
          {dashboard ? (
            <AppSelect
              aria-label="Clip duration"
              value={shortMode ? "short" : long.durationRange}
              onValueChange={changeDashboardDuration}
              disabled={!canChangeMode}
              options={DASHBOARD_DURATIONS}
              prefixIcon={<Clock3 aria-hidden="true" />}
              valueLabel="Duration"
              wrapperClassName="min-w-0"
              triggerClassName={`workspace-glass-control ${styles.settingControl}`}
              contentClassName="min-w-[min(15rem,calc(100vw-2rem))]"
            />
          ) : (
            <AppSelect
              aria-label="Clip format"
              value={mode}
              disabled={!canChangeMode}
              onValueChange={(value) => {
                if (value !== "short" && value !== "long") return;
                setMode(value);
                setFieldError(undefined);
                long.review.resetEstimate();
              }}
              options={CLIP_FORMATS}
              triggerClassName="h-12 rounded-lg bg-background px-3.5"
            />
          )}
          <AppButton
            ref={submitButton}
            type="submit"
            isLoading={
              busy ||
              (dashboard &&
                shortMode &&
                (models.isPending || balance.isPending))
            }
            disabled={shortMode && shortBlocked}
            icon={<ArrowRightIcon className="size-4" />}
            iconPosition="right"
            className={
              dashboard
                ? styles.submit
                : "h-12 w-full px-4 font-semibold hover:bg-(--primary-hover)"
            }
          >
            {dashboard
              ? shortMode
                ? "Create Clips"
                : "Review analysis"
              : shortMode
                ? "Review credits"
                : "Review analysis cost"}
          </AppButton>
        </AppMediaComposer>
        {shortMode && models.isPending && !dashboard && (
          <div role="status" aria-label="Checking model availability">
            <AppSkeleton aria-hidden="true" className="h-3.5 w-32" />
          </div>
        )}
        {shortMode && modelIssue && (
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <p role="alert">{modelIssue}</p>
            {models.isError && (
              <AppButton
                variant="link"
                size="sm"
                onClick={() => void models.refetch()}
              >
                Retry models
              </AppButton>
            )}
          </div>
        )}
        {shortMode && balance.data && !balance.data.enabled && (
          <p role="alert" className="text-sm text-warning">
            New processing is temporarily unavailable because usage-based
            billing is inactive.
          </p>
        )}
        {shortMode && balance.error && (
          <div role="alert" className="text-sm text-destructive">
            Credit balance unavailable.{" "}
            <AppButton
              variant="link"
              size="sm"
              onClick={() => void balance.refetch()}
            >
              Retry balance
            </AppButton>
          </div>
        )}
        {!dashboard && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            {workspace && (
              <ul
                aria-label="Expected output"
                className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground"
              >
                {(shortMode
                  ? [
                      "Vertical 9:16 MP4",
                      "AI-selected highlights",
                      "Burned-in captions",
                    ]
                  : [
                      "Up to three ranked suggestions",
                      "Original aspect ratio",
                      "Adjustable segment boundaries",
                    ]
                ).map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span
                      className="size-1 rounded-full bg-muted-foreground"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            )}
            <AppButton
              variant="ghost"
              size="sm"
              onClick={() => setCreditsHelpOpen(true)}
              className="min-h-8 text-muted-foreground"
              icon={<CircleHelp className="size-4" aria-hidden="true" />}
            >
              How credits work
            </AppButton>
          </div>
        )}
      </form>
      {!shortMode ? (
        <GenerationConfirmation
          mode="analysis"
          estimate={active ? long.review.quote : undefined}
          available={long.review.quote?.availableCredits ?? 0}
          enabled
          busy={long.review.submitting}
          checking={long.review.checking}
          error={long.review.submissionError}
          summary={
            long.review.quote && (
              <p>
                {long.review.quote.title} ·{" "}
                {long.review.quote.durationRange.replace("-", "–")} minutes
              </p>
            )
          }
          returnFocus={() => submitButton.current}
          onCancel={long.review.dismiss}
          onApprove={() => void long.review.approve()}
        />
      ) : (
        <GenerationConfirmation
          returnFocus={() => submitButton.current}
          estimate={active ? confirmation?.estimate : undefined}
          available={
            verifiedAvailable === undefined ||
            balance.data?.available !== verifiedAvailable.prior
              ? (balance.data?.available ??
                confirmation?.estimate.available ??
                0)
              : verifiedAvailable.available
          }
          busy={isPending || checking}
          checking={checking}
          enabled={!!balance.data?.enabled && !balance.error}
          error={confirmationError}
          onCancel={() => {
            if (!submittingRef.current && !isPending) {
              setConfirmation(null);
              setConfirmationError(undefined);
            }
          }}
          onApprove={approveGeneration}
        />
      )}
      <HowCreditsWork
        open={creditsHelpOpen}
        onOpenChange={setCreditsHelpOpen}
        balance={balance.data}
      />
      {!dashboard && (
        <AppDialog
          open={advancedOpen}
          onOpenChange={setAdvancedOpen}
          size="md"
          contentClassName="sm:max-w-xl"
          bodyClassName="max-h-[70vh] overflow-y-auto"
          title="Guide your highlights"
          description="Tell Blynta which moments to prioritize, what to avoid, or what kind of clips you want."
          footer={
            <AppButton
              type="button"
              size="sm"
              onClick={() => setAdvancedOpen(false)}
            >
              Done
            </AppButton>
          }
        >
          {focusInstructions}
        </AppDialog>
      )}
    </div>
  );
}
