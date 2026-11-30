"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AppButton, AppDropdown } from "@blynta/ui";
import {
  CalendarIcon,
  ChevronLeftIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  MoreVerticalIcon,
  Share2Icon,
  TrashIcon,
  YouTubeIcon,
} from "@/features/dashboard/icons";
import styles from "./ClipDetails.module.css";

export interface ClipHeaderProps {
  studioAction: ReactNode;
  backHref: string;
  title: string;
  position: string;
  onDownload?: () => void;
  isDownloading: boolean;
  onShare?: () => void;
  onPublishYouTube?: () => void;
  onSchedule?: () => void;
  hasTranscript: boolean;
  onOpenTranscript: () => void;
  sourceUrl?: string;
  onDelete?: () => void;
}

export function ClipHeader({
  studioAction,
  backHref,
  title,
  position,
  onDownload,
  isDownloading,
  onShare,
  onPublishYouTube,
  onSchedule,
  hasTranscript,
  onOpenTranscript,
  sourceUrl,
  onDelete,
}: ClipHeaderProps) {
  return (
    <header className={styles.toolbar} aria-label="Clip actions">
      <div className={styles.identity}>
        <Link
          href={backHref}
          aria-label="Back to project details"
          className="workspace-glass-control grid size-10 shrink-0 place-items-center rounded-xl"
          title="Back to project details"
        >
          <ChevronLeftIcon className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" title={title}>
            {title}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{position}</p>
        </div>
      </div>
      <div className={styles.actions}>
        {onPublishYouTube && (
          <AppButton
            variant="outline"
            size="sm"
            className={`workspace-glass-control ${styles.standardAction}`}
            onClick={onPublishYouTube}
            aria-label="Publish to YouTube"
            icon={<YouTubeIcon aria-hidden="true" />}
          >
            Publish
          </AppButton>
        )}
        {onShare && (
          <AppButton
            variant="ghost"
            size="sm"
            className={styles.wideAction}
            onClick={onShare}
            aria-label="Share clip link"
            icon={<Share2Icon aria-hidden="true" />}
          >
            Share
          </AppButton>
        )}
        {hasTranscript && (
          <AppButton
            variant="ghost"
            size="sm"
            className={styles.wideAction}
            onClick={onOpenTranscript}
            aria-label="Open transcript"
            icon={<FileTextIcon aria-hidden="true" />}
          >
            Transcript
          </AppButton>
        )}
        {studioAction}
        {onDownload && (
          <AppButton
            variant="outline"
            size="sm"
            className={`workspace-glass-control ${styles.standardAction}`}
            disabled={isDownloading}
            onClick={onDownload}
            icon={<DownloadIcon aria-hidden="true" />}
          >
            {isDownloading ? "Preparing…" : "Download"}
          </AppButton>
        )}
        <AppDropdown
          trigger={
            <AppButton
              variant="ghost"
              size="icon-sm"
              aria-label="More clip actions"
              icon={<MoreVerticalIcon aria-hidden="true" />}
            />
          }
          items={[
            ...(onPublishYouTube
              ? [
                  {
                    label: "Publish to YouTube",
                    onClick: onPublishYouTube,
                    icon: <YouTubeIcon />,
                  },
                ]
              : []),
            ...(onShare
              ? [
                  {
                    label: "Share link",
                    onClick: onShare,
                    icon: <Share2Icon />,
                  },
                ]
              : []),
            ...(hasTranscript
              ? [
                  {
                    label: "Transcript",
                    onClick: onOpenTranscript,
                    icon: <FileTextIcon />,
                  },
                ]
              : []),
            ...(onDownload
              ? [
                  {
                    label: isDownloading
                      ? "Preparing download…"
                      : "Download MP4",
                    disabled: isDownloading,
                    onClick: onDownload,
                    icon: <DownloadIcon />,
                  },
                ]
              : []),
            ...(onSchedule
              ? [
                  {
                    label: "Schedule post",
                    onClick: onSchedule,
                    icon: <CalendarIcon />,
                    separatorBefore: true,
                  },
                ]
              : []),
            ...(sourceUrl
              ? [
                  {
                    label: "Open source video",
                    icon: <ExternalLinkIcon />,
                    onClick: () =>
                      window.open(sourceUrl, "_blank", "noopener,noreferrer"),
                  },
                ]
              : []),
            ...(onDelete
              ? [
                  {
                    label: "Delete short",
                    icon: <TrashIcon />,
                    onClick: onDelete,
                    destructive: true,
                    separatorBefore: true,
                  },
                ]
              : []),
          ]}
        />
      </div>
    </header>
  );
}
