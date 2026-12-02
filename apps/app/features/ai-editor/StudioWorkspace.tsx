"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Maximize,
  Ellipsis,
  Smile,
  Volume2,
  Music2,
  Sparkles,
  Upload,
  ZoomIn,
  History,
} from "lucide-react";
import { toast } from "sonner";
import {
  AppButton as Button,
  AppDialog,
  AppDropdown,
  AppSelect,
  AppQueryState,
  AppSpinner,
  AppTabs,
  AppTabsContent,
  AppTabsList,
  AppTabsTrigger,
} from "@blynta/ui";
import { DropdownMenuItem } from "@blynta/ui/primitives/dropdown-menu";
import { useCurrentUser } from "@/features/auth/queries";
import layout from "./workspace.module.css";
import { useStudioPreferences } from "./useStudioPreferences";
import { StudioConversation } from "./StudioConversation";
import { StudioRenderStatus } from "./StudioRenderStatus";
import { PageContent } from "@/components/layout/PageContent";
import { useProjectClip, useProjectMedia } from "@/features/projects/queries";
import { clipHref } from "@/features/projects/presentation";
import { useAvailableEditingModels } from "./models";
import { ModelSelector, modelSelectionError } from "./ModelSelector";
import { StudioVideoPlayer } from "@blynta/ui/player";
import { StudioPreviewPanel } from "./StudioPreviewPanel";
import { StudioToolDialog } from "./StudioToolDialog";
import { StudioPromptComposer } from "./StudioPromptComposer";
import { useStudioAttachments } from "./attachments";
import { useRouter } from "next/navigation";
import { StudioTimeline } from "./StudioTimeline";
import {
  StudioEditTools,
  toolForItem,
  type StudioTool,
} from "./StudioEditTools";
import { StudioEditCard } from "./StudioEditCard";
import {
  StudioSaveControls,
  StudioCount,
  StudioExportDialog,
} from "./StudioEditorControls";
import { useCompositionDraft } from "./useCompositionDraft";
import { useStudioCaptions } from "./useStudioCaptions";
import { ProposalCard } from "./ProposalCard";
import {
  changeVideoSegments,
  itemKey,
  removeTimelineItem,
  timelineItems,
  sourceTime,
  outputTime,
  splitPoint,
  videoSpans,
  type TimelineItem,
} from "./studio-timeline";
import type { PromptSubmission } from "./contracts";
import {
  downloadEditingVersion,
  studioError,
  useEditingAssets,
  useEditingPlan,
  useEditingSession,
  useEditingState,
  useEditingVersion,
  useEditingVersions,
  useInitializePlan,
  useProposal,
  useProposalAction,
  useProposeEdit,
  useRenderAction,
  useStudioSessions,
  useSessionAction,
} from "./queries";
export function StudioWorkspace({
  jobId,
  clipId,
}: {
  jobId: string;
  clipId: string;
}) {
  const validRoute =
    /^[a-f\d]{24}$/i.test(jobId) && /^[a-f\d]{24}$/i.test(clipId);
  const clip = useProjectClip(jobId, clipId, validRoute);
  const initialize = useInitializePlan();
  const initialized = useRef(false);
  const ready =
    clip.data?.progress.status === "completed" && clip.data.actions.download;
  useEffect(() => {
    if (ready && !initialized.current) {
      initialized.current = true;
      initialize.mutate({ jobId, clipId });
    }
  }, [ready, jobId, clipId, initialize]);
  const planId = initialize.data?._id ?? "";
  const plan = useEditingPlan(planId);
  const draft = useCompositionDraft(plan.data, planId);
  const router = useRouter();
  const [exportOpen, setExportOpen] = useState(false);
  const [leaveHref, setLeaveHref] = useState("");
  const [sideTab, setSideTab] = useState("assistant");
  const [editTool, setEditTool] = useState<StudioTool | null>(null);
  const [selection, setSelection] = useState("");
  const [playhead, setPlayhead] = useState(0);
  const playbackPosition = useRef(0);
  const [seekRequest, setSeekRequest] = useState<{ seconds: number }>();
  useEffect(() => {
    if (!draft.dirty) return;
    // The shell and breadcrumbs use Next links, which do not trigger beforeunload.
    function confirmNavigation(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const target = event.target;
      const link = target instanceof Element ? target.closest("a[href]") : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.download ||
        (link.target && link.target !== "_self")
      )
        return;
      const destination = new URL(link.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        (destination.pathname === window.location.pathname &&
          destination.search === window.location.search)
      )
        return;
      event.preventDefault();
      setLeaveHref(
        destination.pathname + destination.search + destination.hash,
      );
    }
    document.addEventListener("click", confirmNavigation, true);
    return () => document.removeEventListener("click", confirmNavigation, true);
  }, [draft.dirty]);
  const state = useEditingState(clipId, planId);
  const owner = useCurrentUser();
  const sessions = useStudioSessions(clipId, planId);
  const sessionAction = useSessionAction(clipId, planId);
  const preferences = useStudioPreferences(
    owner.data?.id || "",
    clipId,
    sessions.data?.items,
  );
  const sessionId = preferences.selected;
  const { prompt, setPrompt, modelId, setModelId } = preferences;
  const workspaceViewport = useRef<HTMLDivElement>(null);
  const workspaceColumns = useRef<HTMLDivElement>(null);
  const [wideWorkspace, setWideWorkspace] = useState(false);
  useEffect(() => {
    const workspace = workspaceViewport.current;
    const columns = workspaceColumns.current;
    if (!workspace || !columns) return;
    const observer = new ResizeObserver(() => {
      setWideWorkspace(
        getComputedStyle(columns)
          .getPropertyValue("--studio-columns")
          .trim() === "2",
      );
    });
    observer.observe(workspace);
    return () => observer.disconnect();
  }, [ready, planId]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      const workspace = workspaceViewport.current;
      if (!workspace) return;
      const scrollport = workspace.closest("main");
      if (!scrollport) return;
      const available =
        viewport.height +
        viewport.offsetTop -
        scrollport.getBoundingClientRect().top;
      workspace.style.setProperty(
        "--studio-visible-height",
        `${Math.max(0, available)}px`,
      );
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [ready, planId]);
  const history = useEditingSession(clipId, sessionId);
  const propose = useProposeEdit(clipId, planId);
  const [proposalId, setProposalId] = useState("");
  const currentProposal = useProposal(clipId, proposalId);
  const lastApplied = useProposal(
    clipId,
    plan.data?.lastAppliedProposalId ?? "",
  );
  const apply = useProposalAction(clipId, planId, "apply");
  const reject = useProposalAction(clipId, planId, "reject");
  const cancelGeneration = useProposalAction(clipId, planId, "cancel");
  const models = useAvailableEditingModels(
    sessionId ? "edit_refinement" : "edit_planning",
  );
  const [versionId, setVersionId] = useState("");
  const [page, setPage] = useState(1);
  const versions = useEditingVersions(planId, page);
  const recentVersions = useEditingVersions(planId, 1);
  const selectedVersionId =
    versionId || recentVersions.data?.items[0]?._id || "";
  const version = useEditingVersion(selectedVersionId);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsTab, setToolsTab] = useState("history");
  const render = useRenderAction(planId, "preview");
  const cancel = useRenderAction(planId, "cancel");
  const retry = useRenderAction(planId, "retry");
  const original = useProjectMedia(jobId, clipId, !!ready);
  const assets = useEditingAssets();
  const attachments = useStudioAttachments(sessionId);
  const [mode, setPlayerMode] = useState<"original" | "preview">("original");
  const [downloading, setDownloading] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const [fitPreview, setFitPreview] = useState(true);
  const refreshedUrls = useRef(new Set<string>());
  const sendLock = useRef(false);
  const approvalLock = useRef(false);
  const renderLock = useRef(false);
  const renderAttempts = useRef(new Set<number>());
  const newSessionRequest = useRef<string | null>(null);
  const bootstrapStarted = useRef(false);
  const [renderError, setRenderError] = useState<{
    revision: number;
    message: string;
  } | null>(null);
  const submission = useRef<PromptSubmission | null>(null);
  const proposal = currentProposal.data ?? propose.data;
  const allProposals = [...(history.data?.proposals ?? [])];
  for (const p of state.data?.proposals ?? []) {
    if (p.sessionId !== sessionId) continue;
    const i = allProposals.findIndex((v) => v._id === p._id);
    if (i >= 0) allProposals[i] = p;
    else allProposals.push(p);
  }
  if (proposal && proposal.sessionId === sessionId) {
    const i = allProposals.findIndex((p) => p._id === proposal._id);
    if (i >= 0)
      allProposals[i] = {
        ...proposal,
        stage: allProposals[i].stage ?? proposal.stage,
      };
    else allProposals.push(proposal);
  }
  const unresolvedSubmission = propose.isError;
  const saveUnconfirmed =
    apply.isError &&
    allProposals.find((p) => p._id === apply.variables)?.status !== "applied";
  const generating =
    propose.isPending || allProposals.some((p) => p.status === "generating");
  const selectionError = modelSelectionError(models.data, modelId);
  const currentRevisionRendered = recentVersions.data?.items.some(
    (v) => v.revision === plan.data?.revision && v.status === "completed",
  );
  const url =
    mode === "original" ? original.data?.url : version.data?.outputUrl;
  const sourceDuration = clip.data?.durationSeconds ?? 0;
  const composition = draft.composition;
  const duration =
    videoSpans(composition).at(-1)?.end ??
    plan.data?.outputDuration ??
    sourceDuration;
  const hasMusic = assets.data?.items.some(
    (asset) => asset.kind === "audio" && asset.duration,
  );
  const examplePrompts = [
    ...(duration >= 3
      ? [
          {
            label: "Add a smooth zoom",
            prompt: "Add a smooth zoom during the first three seconds.",
            Icon: ZoomIn,
          },
        ]
      : []),
    ...(hasMusic && duration > 3
      ? [
          {
            label: "Add background music",
            prompt: "Add background music from 00:03 to the end.",
            Icon: Music2,
          },
        ]
      : []),
    {
      label: "Add an emoji",
      prompt: "Add a 😎 emoji to the center of the video.",
      Icon: Smile,
    },
    {
      label: "Lower the original audio",
      prompt: "Lower the original audio to 70%.",
      Icon: Volume2,
    },
  ];
  const items = timelineItems(composition, duration);
  const selected = items.find((item) => itemKey(item) === selection);
  const pending = allProposals.filter(
    (item) => item.status === "pending" || item.status === "applying",
  );
  const editingBusy =
    draft.saving ||
    apply.isPending ||
    generating ||
    unresolvedSubmission ||
    pending.some((item) => item.status === "applying") ||
    saveUnconfirmed;
  const audio = composition?.audio.original;
  const edits = items.filter((item) => {
    if (item.id === "original-audio")
      return (
        !!audio &&
        (!audio.enabled ||
          audio.gain !== 1 ||
          !!audio.fadeIn ||
          !!audio.fadeOut ||
          audio.mutes.length > 0 ||
          audio.automation.length > 0)
      );
    if (item.track === "video") {
      const segments = composition?.video?.segments;
      const segment = segments?.[0];
      return (
        !!segments?.length &&
        (segments.length > 1 ||
          segment?.type !== "video" ||
          segment.sourceStart !== 0 ||
          Math.abs(segment.sourceEnd - sourceDuration) > 0.05)
      );
    }
    return true;
  });
  const changeCount =
    edits.length +
    pending.reduce((sum, item) => sum + (item.patch?.changes.length ?? 1), 0);
  const captionUrl = useStudioCaptions(
    mode === "preview" &&
      plan.data &&
      version.data?.revision === plan.data.revision
      ? plan.data.plan.captions
      : undefined,
  );
  const completedNotice = useRef("");
  const exportVersion =
    version.data?.revision === plan.data?.revision ? version.data : undefined;

  function seek(time: number, target = mode) {
    const next = Math.max(0, Math.min(duration, time));
    playbackPosition.current = next;
    setPlayhead(next);
    setSeekRequest({
      seconds: target === "original" ? sourceTime(composition, next) : next,
    });
  }

  function onPlaybackTime(time: number) {
    const next =
      mode === "original" && composition?.video?.segments.length
        ? outputTime(composition, time, playbackPosition.current)
        : time;
    playbackPosition.current = next;
    setPlayhead(next);
  }

  function setMode(next: "original" | "preview") {
    setSeekRequest({
      seconds:
        next === "original"
          ? sourceTime(composition, playbackPosition.current)
          : playbackPosition.current,
    });
    setPlayerMode(next);
    setPlaybackFailed(false);
  }

  function selectItem(item: TimelineItem) {
    setSelection(itemKey(item));
    setEditTool(toolForItem(composition, item));
    preferences.setTab("preview");
  }

  function focusPrompt(text: string) {
    setPrompt(text);
    setSideTab("assistant");
    preferences.setTab("chat");
    requestAnimationFrame(() =>
      document.getElementById("studio-prompt")?.focus(),
    );
  }

  function removeItem(item: TimelineItem) {
    if (editingBusy) return;
    draft.edit((value) => removeTimelineItem(value, item));
    if (selection === itemKey(item)) setSelection("");
  }

  const split = splitPoint(composition, selected, playhead);
  const segmentCount = composition?.video?.segments.length ?? 0;
  const duplicate =
    selected?.track === "video" &&
    composition?.video?.segments.find((item) => item.id === selected.id);
  const canDuplicate =
    !!duplicate &&
    !duplicate.crossfade &&
    !composition?.video?.segments.some((item) => item.crossfade) &&
    segmentCount < 24 &&
    duration + selected!.end - selected!.start <= 600;

  async function saveDraft() {
    if (editingBusy) return;
    const saved = await draft.commit();
    if (saved) await renderPreview(saved.revision);
  }

  function openExport() {
    const current = recentVersions.data?.items.find(
      (item) =>
        item.revision === plan.data?.revision && item.status !== "cancelled",
    );
    if (current && (!exportVersion || exportVersion.status === "cancelled"))
      setVersionId(current._id);
    setExportOpen(true);
  }

  useEffect(() => {
    const current = version.data;
    if (
      current?.status === "completed" &&
      current.revision === plan.data?.revision &&
      current.outputUrl &&
      renderAttempts.current.has(current.revision) &&
      completedNotice.current !== current._id
    ) {
      completedNotice.current = current._id;
      setSeekRequest({ seconds: playbackPosition.current });
      setPlayerMode("preview");
      setPlaybackFailed(false);
      toast.success("Edited preview ready.");
    }
  }, [version.data, plan.data?.revision]);
  const clipTitle = clip.data?.metadata.title || "AI video edit";
  async function submit(reuse = false) {
    if (
      sendLock.current ||
      draft.dirty ||
      draft.saving ||
      generating ||
      !plan.data ||
      (reuse ? !submission.current : !prompt.trim()) ||
      selectionError ||
      (!reuse && attachments.blocked)
    )
      return;
    if (!reuse)
      submission.current = {
        planId,
        prompt: prompt.trim(),
        requestId: crypto.randomUUID(),
        ...(attachments.selectedAssetIds.length
          ? { selectedAssetIds: attachments.selectedAssetIds }
          : {}),
        ...(sessionId ? { sessionId } : {}),
        ...(modelId === "auto" ? {} : { modelId }),
      };
    if (!submission.current) return;
    sendLock.current = true;
    try {
      const result = await propose.mutateAsync(submission.current);
      if (result.sessionId !== sessionId) preferences.select(result.sessionId);
      setProposalId(result._id);
      setPrompt("");
      attachments.clear();
      submission.current = null;
    } catch (error) {
      toast.error(studioError(error));
    } finally {
      sendLock.current = false;
    }
  }
  async function approve(id: string, action: "apply" | "reject") {
    if (
      approvalLock.current ||
      (action === "apply" && (draft.dirty || draft.saving))
    )
      return;
    approvalLock.current = true;
    try {
      const previous = plan.data;
      const result = await (action === "apply" ? apply : reject).mutateAsync(
        id,
      );
      const expected = allProposals.find((p) => p._id === id)?.baseRevision;
      toast.success(
        action === "apply"
          ? "noChanges" in result && result.noChanges
            ? "No changes needed."
            : "Changes saved. Preparing preview…"
          : "Proposal rejected.",
      );
      if (
        action === "apply" &&
        "revision" in result &&
        !("noChanges" in result && result.noChanges) &&
        expected !== undefined &&
        result.revision === expected + 1
      ) {
        if (previous) draft.recordApplied(result, previous);
        await renderPreview(result.revision);
      }
    } catch (error) {
      toast.error(studioError(error));
    } finally {
      approvalLock.current = false;
    }
  }
  async function renderPreview(revision = plan.data?.revision) {
    if (renderLock.current || !revision) return;
    renderLock.current = true;
    renderAttempts.current.add(revision);
    setRenderError(null);
    try {
      const result = await render.mutateAsync({ expectedRevision: revision });
      setVersionId(result._id);
      if (result.status === "completed") setMode("preview");
      setPage(1);
      setPlaybackFailed(false);
    } catch (error) {
      setRenderError({
        revision,
        message:
          "Your edits are saved. The preview couldn’t be requested. Retry rendering without applying again.",
      });
      toast.error(studioError(error));
    } finally {
      renderLock.current = false;
    }
  }
  // Recover the Apply → Render gap after navigation or a lost apply response.
  useEffect(() => {
    const revision = plan.data?.revision;
    if (
      !revision ||
      !recentVersions.isSuccess ||
      !state.isSuccess ||
      renderLock.current ||
      renderAttempts.current.has(revision)
    )
      return;
    const applied = [lastApplied.data, ...state.data.proposals].some(
      (p) =>
        p?.status === "applied" &&
        p.appliedRevision === revision &&
        !p.noChanges,
    );
    const existing = recentVersions.data.items.find(
      (v) => v.revision === revision,
    );
    if (applied && (!existing || existing.status === "queued"))
      void renderPreview(revision);
  });

  async function resumeConversation() {
    if (
      !planId ||
      bootstrapStarted.current ||
      !sessions.isSuccess ||
      sessionId ||
      !preferences.ready ||
      sessionAction.isPending
    )
      return;
    bootstrapStarted.current = true;
    try {
      newSessionRequest.current ??= crypto.randomUUID();
      const session = await sessionAction.mutateAsync({
        requestId: newSessionRequest.current,
        resumeLatest: true,
      });
      preferences.select(session._id);
    } catch (error) {
      toast.error(studioError(error));
    }
  }
  useEffect(() => {
    void resumeConversation();
  });
  async function download() {
    if (!version.data || version.data.status !== "completed" || downloading)
      return;
    setDownloading(true);
    try {
      const { signedUrl } = await downloadEditingVersion(version.data._id);
      const anchor = document.createElement("a");
      anchor.href = signedUrl;
      anchor.download = `blynta-edit-r${version.data.revision}.mp4`;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (error) {
      toast.error(studioError(error));
    } finally {
      setDownloading(false);
    }
  }
  function recoverPlayback() {
    setPlaybackFailed(true);
    if (
      mode === "original" &&
      original.data &&
      Date.now() - original.dataUpdatedAt <
        Math.max(0, original.data.expiresInSeconds - 15) * 1000
    )
      return;
    const identity =
      mode === "original"
        ? `original:${original.dataUpdatedAt}`
        : `preview:${selectedVersionId}`;
    if (!url || refreshedUrls.current.has(identity)) return;
    refreshedUrls.current.add(identity);
    void (mode === "original" ? original.refetch() : version.refetch()).then(
      (result) => {
        if (result.isSuccess) setPlaybackFailed(false);
      },
    );
  }
  if (!validRoute)
    return (
      <PageContent>
        <EmptyWorkspace message="This clip could not be found. Open AI Studio from your clip details." />
      </PageContent>
    );
  if (clip.isError && !clip.data)
    return (
      <PageContent>
        <AppQueryState
          className="mx-auto max-w-3xl"
          title="Your clip couldn’t be loaded"
          description="The service may be offline. Retry to load the clip and its editing workspace."
          onRetry={() => void clip.refetch()}
          retrying={clip.isFetching}
        />
      </PageContent>
    );
  if (clip.isPending)
    return (
      <PageContent workspace>
        <WorkspaceLoading />
      </PageContent>
    );
  if (!ready)
    return (
      <PageContent>
        <EmptyWorkspace message="This clip is not ready to edit. Wait for processing to finish." />
      </PageContent>
    );
  if (initialize.isError || (plan.isError && !plan.data))
    return (
      <PageContent>
        <div className="mx-auto max-w-5xl space-y-4">
          <AppQueryState
            title="Your editing workspace couldn’t be loaded"
            description="The editing service may be offline. Your original clip is still available; editing actions will return when the workspace loads."
            onRetry={() =>
              initialize.isError
                ? initialize.mutate({ jobId, clipId })
                : void plan.refetch()
            }
            retrying={initialize.isPending || plan.isFetching}
          >
            <Button
              variant="ghost"
              nativeButton={false}
              role="link"
              render={<Link href={clipHref(jobId, clipId)} />}
            >
              Open original clip
            </Button>
          </AppQueryState>
          {original.data && (
            <section
              aria-label="Original clip"
              className="flex h-[min(60dvh,520px)] items-center justify-center rounded-lg border bg-muted/40 p-4"
            >
              <StudioVideoPlayer
                key={original.data.url}
                src={original.data.url}
                onError={recoverPlayback}
                ariaLabel="Original clip"
                className="h-full w-auto max-w-full"
              />
            </section>
          )}
        </div>
      </PageContent>
    );
  return (
    <PageContent workspace>
      <div
        className={layout.workspace}
        data-studio-workspace
        ref={workspaceViewport}
      >
        <header
          className={layout.clipHeader}
          role="group"
          aria-label="Clip tools"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={<Link href="/studio" />}
              aria-label="Back to AI Studio"
            >
              <ArrowLeft />
            </Button>
            <h1 className={layout.clipTitle} title={clipTitle}>
              {clipTitle}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <AppDropdown
              trigger={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="More editor actions"
                >
                  <Ellipsis />
                </Button>
              }
            >
              <DropdownMenuItem
                onClick={() => {
                  setToolsTab("history");
                  setToolsOpen(true);
                }}
              >
                <History /> History
              </DropdownMenuItem>
            </AppDropdown>
            <Button
              size="sm"
              className={layout.export}
              disabled={!plan.data || draft.saving || apply.isPending}
              onClick={openExport}
            >
              <Upload /> Export
            </Button>
          </div>
        </header>
        <AppTabs
          value={preferences.tab}
          onValueChange={preferences.setTab}
          className={layout.views}
        >
          <div className={layout.mobileToolbar}>
            <AppTabsList
              size="sm"
              className={layout.mobileTabs}
              aria-label="Workspace view"
            >
              <AppTabsTrigger size="sm" value="preview">
                Editor
              </AppTabsTrigger>
              <AppTabsTrigger size="sm" value="chat">
                Assistant
              </AppTabsTrigger>
            </AppTabsList>
            <StudioSaveControls
              canUndo={draft.canUndo}
              canRedo={draft.canRedo}
              disabled={editingBusy}
              saving={draft.saving || apply.isPending}
              dirty={draft.dirty}
              ready={!!plan.data}
              unconfirmed={saveUnconfirmed}
              onUndo={draft.undo}
              onRedo={draft.redo}
              onSave={() => void saveDraft()}
            />
          </div>
          <div ref={workspaceColumns} className={layout.split}>
            <AppTabsContent
              keepMounted
              value="preview"
              className={layout.editor}
              {...(wideWorkspace && {
                hidden: false,
                inert: false,
                role: "region",
                "aria-label": "Clip editor",
                "aria-labelledby": undefined,
                tabIndex: undefined,
              })}
            >
              <div className={layout.preview}>
                <StudioPreviewPanel
                  preventUpscaling={!fitPreview}
                  toolbar={
                    <AppTabs
                      value={mode}
                      onValueChange={(value) =>
                        setMode(value as "original" | "preview")
                      }
                      className={layout.previewToolbar}
                    >
                      <AppTabsList size="sm" aria-label="Video version">
                        <AppTabsTrigger size="sm" value="original">
                          Original
                        </AppTabsTrigger>
                        <AppTabsTrigger size="sm" value="preview">
                          Edited preview
                        </AppTabsTrigger>
                      </AppTabsList>
                      <div className={layout.previewOptions}>
                        {composition?.video && (
                          <AppSelect
                            aria-label="Output aspect ratio"
                            size="sm"
                            value={composition.video.aspectRatio}
                            disabled={editingBusy}
                            options={[
                              { value: "preserve", label: "Source" },
                              ...["9:16", "16:9", "1:1", "4:5"].map(
                                (ratio) => ({ value: ratio, label: ratio }),
                              ),
                            ]}
                            onValueChange={(aspectRatio) =>
                              draft.edit((value) =>
                                value.video
                                  ? {
                                      ...value,
                                      video: { ...value.video, aspectRatio },
                                    }
                                  : value,
                              )
                            }
                          />
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label="Fit preview"
                          aria-pressed={fitPreview}
                          onClick={() => setFitPreview((previous) => !previous)}
                        >
                          <Maximize /> {fitPreview ? "Fit" : "Actual size"}
                        </Button>
                      </div>
                    </AppTabs>
                  }
                  mode={mode}
                  seekRequest={seekRequest}
                  onTimeChange={onPlaybackTime}
                  captionsUrl={captionUrl}
                  setPlaybackFailed={setPlaybackFailed}
                  url={url}
                  version={version.data}
                  plan={plan.data}
                  playbackFailed={playbackFailed}
                  onPlaybackError={recoverPlayback}
                  sourcePending={original.isPending}
                  sourceError={original.isError}
                  previewError={version.isError}
                  refreshSource={original.refetch}
                  refreshPreview={version.refetch}
                  currentRevisionRendered={currentRevisionRendered}
                  renderPending={render.isPending}
                  renderRunning={recentVersions.data?.items.some(
                    (v) =>
                      v.revision === plan.data?.revision &&
                      (v.status === "queued" || v.status === "processing"),
                  )}
                  applying={apply.isPending || draft.saving || draft.dirty}
                  onRender={() => void renderPreview()}
                  renderFeedback={
                    renderError &&
                    renderError.revision === plan.data?.revision ? (
                      <div
                        role="alert"
                        className="w-full text-xs leading-5 text-muted-foreground"
                      >
                        {renderError.message}
                        <Button
                          size="sm"
                          variant="link"
                          disabled={render.isPending}
                          onClick={() =>
                            void renderPreview(renderError.revision)
                          }
                        >
                          Retry render
                        </Button>
                      </div>
                    ) : selectedVersionId &&
                      (version.data?.status !== "completed" ||
                        version.isError) ? (
                      <StudioRenderStatus
                        inline
                        version={version.data}
                        loading={version.isPending}
                        error={
                          version.isError
                            ? studioError(version.error)
                            : undefined
                        }
                        busy={cancel.isPending || retry.isPending}
                        onCancel={() =>
                          void cancel
                            .mutateAsync(selectedVersionId)
                            .catch((e) => toast.error(studioError(e)))
                        }
                        onRetry={() =>
                          void retry
                            .mutateAsync(selectedVersionId)
                            .catch((e) => toast.error(studioError(e)))
                        }
                      />
                    ) : undefined
                  }
                />
              </div>
              <StudioTimeline
                renderTools={(actions, tracks) => (
                  <StudioEditTools
                    tool={editTool}
                    actions={actions}
                    onTool={(tool) => {
                      setSelection("");
                      setEditTool(tool);
                    }}
                    onMedia={() => {
                      setToolsTab("media");
                      setToolsOpen(true);
                    }}
                    selected={selected}
                    plan={composition}
                    duration={duration}
                    sourceDuration={sourceDuration}
                    playhead={playhead}
                    assets={assets.data?.items ?? []}
                    disabled={editingBusy}
                    onEdit={(value) => draft.edit(() => value)}
                    onSuggest={focusPrompt}
                  >
                    {tracks}
                  </StudioEditTools>
                )}
                items={items}
                duration={duration}
                playhead={playhead}
                onSeek={seek}
                selected={selected}
                onSelect={selectItem}
                source={original.data?.url}
                sourceDuration={sourceDuration}
                segments={composition?.video?.segments}
                onSplit={
                  !editingBusy && split && segmentCount < 24
                    ? () =>
                        draft.edit((value) =>
                          changeVideoSegments(value, (segments) =>
                            segments.flatMap((segment) =>
                              segment.id === split.segment.id
                                ? [
                                    {
                                      ...split.segment,
                                      sourceEnd: split.point,
                                    },
                                    {
                                      ...split.segment,
                                      id: crypto.randomUUID(),
                                      sourceStart: split.point,
                                    },
                                  ]
                                : [segment],
                            ),
                          ),
                        )
                    : undefined
                }
                onDuplicate={
                  !editingBusy && canDuplicate && duplicate
                    ? () =>
                        draft.edit((value) =>
                          changeVideoSegments(value, (segments) => [
                            ...segments,
                            { ...duplicate, id: crypto.randomUUID() },
                          ]),
                        )
                    : undefined
                }
                onRemove={
                  !editingBusy &&
                  selected &&
                  selected.track !== "video" &&
                  selected.id !== "original-audio"
                    ? () => removeItem(selected)
                    : undefined
                }
              />
            </AppTabsContent>
            <AppTabsContent
              keepMounted
              value="chat"
              className={layout.chat}
              {...(wideWorkspace && {
                hidden: false,
                inert: false,
                role: "region",
                "aria-label": "AI editing assistant",
                "aria-labelledby": undefined,
                tabIndex: undefined,
              })}
            >
              <AppTabs
                value={sideTab}
                onValueChange={setSideTab}
                className="min-h-0 flex-1 gap-0"
              >
                <AppTabsList
                  aria-label="Assistant panels"
                  variant="line"
                  className={layout.sideTabs}
                >
                  <AppTabsTrigger variant="line" value="assistant">
                    <Sparkles /> AI Assistant
                  </AppTabsTrigger>
                  <AppTabsTrigger variant="line" value="edits">
                    Edits <StudioCount count={changeCount} />
                  </AppTabsTrigger>
                </AppTabsList>
                <AppTabsContent
                  value="assistant"
                  keepMounted
                  className={layout.assistantPane}
                >
                  <StudioConversation
                    examples={examplePrompts}
                    onApprove={(id, action) => void approve(id, action)}
                    proposals={allProposals}
                    assets={assets.data?.items}
                    key={sessionId}
                    hasOlder={history.hasNextPage}
                    loadingOlder={history.isFetchingNextPage}
                    onLoadOlder={() => history.fetchNextPage()}
                    messages={history.data?.messages ?? []}
                    plan={plan.data}
                    loading={
                      state.isPending ||
                      !preferences.ready ||
                      sessionAction.isPending ||
                      (!!sessionId && history.isPending)
                    }
                    generating={generating}
                    busy={
                      apply.isPending ||
                      render.isPending ||
                      reject.isPending ||
                      generating ||
                      unresolvedSubmission ||
                      draft.dirty ||
                      draft.saving
                    }
                    onSuggest={focusPrompt}
                    renderApplied={(proposal) => {
                      const ids =
                        proposal.patch?.changes.flatMap((change) => {
                          if ("operation" in change)
                            return [change.operationId ?? change.operation.id];
                          if ("track" in change)
                            return [change.trackId ?? change.track.id];
                          if (change.action === "update_original_audio")
                            return ["original-audio"];
                          return [];
                        }) ?? [];
                      return edits
                        .filter((item) => ids.includes(item.id))
                        .map((item) => (
                          <StudioEditCard
                            key={itemKey(item)}
                            item={item}
                            selected={selected}
                            onSelect={(selected) => {
                              selectItem(selected);
                              seek(selected.start);
                            }}
                            onRemove={removeItem}
                            disabled={editingBusy}
                          />
                        ));
                    }}
                    onCancelGeneration={(id) => {
                      if (!cancelGeneration.isPending)
                        cancelGeneration.mutate(id, {
                          onError: (error) => toast.error(studioError(error)),
                        });
                    }}
                  >
                    {(sessions.isError || sessionAction.isError) && (
                      <p role="alert" className="text-sm text-muted-foreground">
                        The conversation couldn’t be loaded.{" "}
                        <Button
                          size="sm"
                          variant="link"
                          disabled={
                            sessions.isFetching || sessionAction.isPending
                          }
                          onClick={() => {
                            if (sessions.isError) void sessions.refetch();
                            else {
                              bootstrapStarted.current = false;
                              void resumeConversation();
                            }
                          }}
                        >
                          Retry conversation
                        </Button>
                      </p>
                    )}
                    {(state.isError || history.isError) && (
                      <div role="alert" className="text-sm text-destructive">
                        {studioError(state.error ?? history.error)}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            void state.refetch();
                            if (sessionId) void history.refetch();
                          }}
                        >
                          Reload history
                        </Button>
                      </div>
                    )}
                    {(saveUnconfirmed || reject.isError) && (
                      <div role="alert" className="text-sm text-destructive">
                        {studioError(apply.error ?? reject.error)}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            void plan.refetch();
                            void state.refetch();
                          }}
                        >
                          Refresh editing plan
                        </Button>
                      </div>
                    )}
                  </StudioConversation>
                  <StudioPromptComposer
                    prompt={prompt}
                    onChange={setPrompt}
                    onSubmit={() => void submit()}
                    disabled={
                      generating ||
                      unresolvedSubmission ||
                      !preferences.ready ||
                      !sessionId
                    }
                    busy={generating}
                    sendDisabled={
                      draft.dirty ||
                      draft.saving ||
                      !plan.data ||
                      !sessionId ||
                      !preferences.ready ||
                      !prompt.trim() ||
                      generating ||
                      !!selectionError ||
                      unresolvedSubmission ||
                      draft.dirty ||
                      draft.saving
                    }
                    attachments={attachments}
                    assets={assets.data?.items ?? []}
                    error={
                      !models.isPending &&
                      (selectionError || models.isError) ? (
                        <div
                          role="alert"
                          className="text-xs leading-5 text-muted-foreground"
                        >
                          {models.isError ||
                          (modelId === "auto" && !models.data?.defaultModelId)
                            ? "AI editing is unavailable. Retry model settings or contact support."
                            : selectionError}
                          <Button
                            size="sm"
                            variant="link"
                            disabled={models.isFetching}
                            onClick={() => void models.refetch()}
                          >
                            Retry model settings
                          </Button>
                        </div>
                      ) : undefined
                    }
                    modelControl={
                      <ModelSelector
                        compact
                        data={models.data}
                        loading={models.isPending}
                        error={models.isError}
                        selected={modelId}
                        onChange={setModelId}
                        disabled={generating || unresolvedSubmission}
                      />
                    }
                    retry={
                      propose.isError ? (
                        <div
                          role="alert"
                          className="space-y-2 text-xs text-destructive"
                        >
                          <p>
                            {studioError(propose.error)} The original submission
                            is retained for a safe retry.
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={generating}
                            onClick={() => void submit(true)}
                          >
                            Retry same submission
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              submission.current = null;
                              propose.reset();
                            }}
                          >
                            Dismiss retry
                          </Button>
                        </div>
                      ) : undefined
                    }
                  />
                  {draft.dirty && (
                    <p
                      role="status"
                      className="order-3 px-3 text-xs text-muted-foreground"
                    >
                      Save your draft before applying or requesting an AI edit.
                    </p>
                  )}
                </AppTabsContent>
                <AppTabsContent value="edits" className={layout.editsPane}>
                  {pending.map((item) => (
                    <ProposalCard
                      key={item._id}
                      plan={plan.data}
                      proposal={item}
                      assets={assets.data?.items}
                      busy={editingBusy || draft.dirty}
                      onApply={() => void approve(item._id, "apply")}
                      onReject={() => void approve(item._id, "reject")}
                      onRevise={() =>
                        focusPrompt("Revise the previous suggestion. ")
                      }
                    />
                  ))}
                  {!!edits.length && (
                    <p role="status" className="text-xs text-muted-foreground">
                      {draft.dirty
                        ? "Draft changes · Save to update the preview."
                        : "Saved composition"}
                    </p>
                  )}
                  {edits.map((item) => (
                    <StudioEditCard
                      key={itemKey(item)}
                      item={item}
                      selected={selected}
                      onSelect={(item) => {
                        selectItem(item);
                        seek(item.start);
                      }}
                      onRemove={removeItem}
                      disabled={editingBusy}
                    />
                  ))}
                  {!edits.length && !pending.length && (
                    <p className="py-3 text-sm text-muted-foreground">
                      Edits will appear here when you add them to the timeline.
                    </p>
                  )}
                </AppTabsContent>
              </AppTabs>
            </AppTabsContent>
          </div>
        </AppTabs>
        <StudioExportDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          version={exportVersion}
          dirty={draft.dirty}
          saving={draft.saving}
          downloading={downloading}
          rendering={render.isPending}
          renderError={
            renderError?.revision === plan.data?.revision
              ? renderError?.message
              : undefined
          }
          busy={cancel.isPending || retry.isPending}
          onRender={() =>
            draft.dirty ? void saveDraft() : void renderPreview()
          }
          onDownload={() => void download()}
          onCancel={() =>
            void cancel
              .mutateAsync(selectedVersionId)
              .catch((error) => toast.error(studioError(error)))
          }
          onRetry={() =>
            void retry
              .mutateAsync(selectedVersionId)
              .catch((error) => toast.error(studioError(error)))
          }
        />
        <AppDialog
          open={!!leaveHref}
          onOpenChange={(value) => {
            if (!value) setLeaveHref("");
          }}
          title="Discard changes?"
          description="You have unsaved timeline edits. If you leave now, those edits will be lost."
          confirmation={{
            variant: "discard",
            label: "Discard edits",
            onConfirm: () => {
              draft.discard();
              router.push(leaveHref);
            },
          }}
        />
        <StudioToolDialog
          attachments={attachments}
          versions={versions}
          assets={assets}
          page={page}
          setPage={setPage}
          versionId={selectedVersionId}
          open={toolsOpen}
          onOpenChange={setToolsOpen}
          tab={toolsTab}
          renderBusy={cancel.isPending || retry.isPending}
          onCancel={(id) =>
            void cancel
              .mutateAsync(id)
              .catch((e) => toast.error(studioError(e)))
          }
          onRetry={(id) =>
            void retry.mutateAsync(id).catch((e) => toast.error(studioError(e)))
          }
          onVersionSelect={(id) => {
            setVersionId(id);
            setMode("preview");
            setPlaybackFailed(false);
            setToolsOpen(false);
          }}
          onAttach={attachments.select}
          generating={generating || apply.isPending || reject.isPending}
          unresolvedSubmission={unresolvedSubmission}
        />
      </div>
    </PageContent>
  );
}

function EmptyWorkspace({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border p-8">
      <h1 className="text-xl font-semibold">AI Studio</h1>
      <p role="alert" className="mt-3 text-sm text-muted-foreground">
        {message}
      </p>
      <Link
        href="/studio"
        className="mt-5 inline-block text-sm text-primary hover:underline"
      >
        Back to AI Studio
      </Link>
    </div>
  );
}
function WorkspaceLoading() {
  return (
    <div
      role="status"
      className="flex h-full min-h-80 items-center justify-center gap-2 text-sm text-muted-foreground"
    >
      <AppSpinner size="xs" />
      Loading editor…
    </div>
  );
}
