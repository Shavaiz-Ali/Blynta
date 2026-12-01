"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AppButton as Button, AppDialog, AppSpinner } from "@blynta/ui";
import { Download, Redo2, Undo2, Upload } from "lucide-react";
import type { EditingVersion } from "./contracts";
import { StudioRenderStatus } from "./StudioRenderStatus";
import styles from "./workspace.module.css";

const subscribe = () => () => {};
const getSlot = () => document.getElementById("studio-header-actions");
const noSlot = () => null;

export function StudioSaveControls({
  canUndo,
  canRedo,
  disabled,
  saving,
  dirty,
  ready,
  unconfirmed,
  onUndo,
  onRedo,
  onSave,
}: {
  canUndo: boolean;
  canRedo: boolean;
  disabled: boolean;
  saving: boolean;
  dirty: boolean;
  ready: boolean;
  unconfirmed: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
}) {
  const slot = useSyncExternalStore(subscribe, getSlot, noSlot);
  const buttons = (className?: string) => (
    <div className={className ?? "flex items-center gap-1.5"}>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Undo edit"
        title="Undo edit"
        disabled={disabled || !canUndo}
        onClick={onUndo}
      >
        <Undo2 />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Redo edit"
        title="Redo edit"
        disabled={disabled || !canRedo}
        onClick={onRedo}
      >
        <Redo2 />
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled || !dirty}
        onClick={onSave}
      >
        {saving ? (
          <>
            <AppSpinner size="xs" /> Saving…
          </>
        ) : dirty ? (
          "Save"
        ) : unconfirmed ? (
          "Save unconfirmed"
        ) : ready ? (
          "Saved"
        ) : (
          "Save"
        )}
      </Button>
    </div>
  );
  return (
    <>
      {slot && createPortal(buttons(), slot)}
      {buttons(slot ? styles.mobileSave : "flex items-center gap-1.5")}
    </>
  );
}

export function StudioExportDialog({
  open,
  onOpenChange,
  version,
  dirty,
  saving,
  downloading,
  rendering,
  renderError,
  busy,
  onRender,
  onDownload,
  onCancel,
  onRetry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  version?: EditingVersion;
  dirty: boolean;
  saving: boolean;
  downloading: boolean;
  rendering: boolean;
  renderError?: string;
  busy: boolean;
  onRender: () => void;
  onDownload: () => void;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const available = version?.status === "completed";
  const active =
    version?.status === "queued" || version?.status === "processing";
  return (
    <AppDialog
      size="md"
      title="Export clip"
      open={open}
      onOpenChange={onOpenChange}
      description={
        dirty
          ? "Save the current draft and render it as an MP4."
          : "Render the saved edit and download the MP4."
      }
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {available && !dirty ? (
            <Button disabled={downloading} onClick={onDownload}>
              <Download />
              {downloading ? "Preparing…" : "Download MP4"}
            </Button>
          ) : (
            <Button
              disabled={
                saving ||
                rendering ||
                (active && !dirty) ||
                (version?.status === "failed" && !dirty)
              }
              onClick={onRender}
            >
              {saving || rendering ? <AppSpinner size="xs" /> : <Upload />}
              {saving
                ? "Saving…"
                : rendering || (active && !dirty)
                  ? "Rendering…"
                  : dirty
                    ? "Save and render"
                    : renderError
                      ? "Retry render"
                      : "Render MP4"}
            </Button>
          )}
        </>
      }
    >
      {!!renderError && (
        <p role="alert" className="text-sm text-destructive">
          {renderError}
        </p>
      )}
      {version && !dirty && (
        <StudioRenderStatus
          inline
          version={version}
          loading={false}
          busy={busy}
          onCancel={onCancel}
          onRetry={onRetry}
        />
      )}
    </AppDialog>
  );
}

export function StudioCount({ count }: { count: number }) {
  return <span className={styles.count}>{count}</span>;
}

export function StudioToolbarEnd({ children }: { children: ReactNode }) {
  return <div className={styles.toolbarEnd}>{children}</div>;
}
