"use client";

import { AppButton } from "@blynta/ui";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { DownloadIcon } from "@/features/dashboard/icons";
import { X } from "lucide-react";
import { ClipPreview, type ClipPreviewProps } from "./ClipPreview";

export interface VideoWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: string;
  preview: ClipPreviewProps;
  isDownloading: boolean;
  onDownload: () => void;
}

export function VideoWorkspaceDialog({
  open,
  onOpenChange,
  context,
  preview,
  isDownloading,
  onDownload,
}: VideoWorkspaceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ClipPreview {...preview} launchDialog />
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[min(52rem,calc(100vw-1rem))] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[min(52rem,calc(100vw-2rem))]"
      >
        <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <DialogTitle className="truncate text-base font-semibold">
              {preview.title}
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              {context}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <AppButton
              size="sm"
              variant="outline"
              className="workspace-glass-control"
              aria-label={isDownloading ? "Preparing download" : "Download MP4"}
              disabled={isDownloading}
              onClick={onDownload}
              icon={<DownloadIcon aria-hidden="true" />}
            >
              <span className="hidden sm:inline">
                {isDownloading ? "Preparing…" : "Download"}
              </span>
            </AppButton>
            <DialogClose
              render={
                <AppButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close media workspace"
                  icon={<X aria-hidden="true" />}
                />
              }
            />
          </div>
        </header>
        {open && <ClipPreview {...preview} large />}
      </DialogContent>
    </Dialog>
  );
}
