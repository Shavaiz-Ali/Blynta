"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { AppButton, AppDropdown } from "@blynta/ui";
import {
  CalendarIcon,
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
  aiEditorHref?: string;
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
  aiEditorHref,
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
    <PageHeading
      title={title}
      description={position}
      className={styles.toolbar}
      titleClassName={styles.clipTitle}
      actions={
        <div className={styles.actions} role="group" aria-label="Clip actions">
          {onPublishYouTube && (
            <AppButton
              variant="outline"
              className={styles.standardAction}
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
              className={styles.wideAction}
              onClick={onOpenTranscript}
              aria-label="Open transcript"
              icon={<FileTextIcon aria-hidden="true" />}
            >
              Transcript
            </AppButton>
          )}
          {aiEditorHref && (
            <AppButton
              nativeButton={false}
              role="link"
              render={<Link href={aiEditorHref} />}
              icon={<Sparkles aria-hidden="true" />}
            >
              Edit with AI
            </AppButton>
          )}
          {studioAction}
          {onDownload && (
            <AppButton
              variant="outline"
              className={styles.standardAction}
              isLoading={isDownloading}
              onClick={onDownload}
              icon={<DownloadIcon aria-hidden="true" />}
            >
              Download
            </AppButton>
          )}
          <AppDropdown
            trigger={
              <AppButton
                variant="ghost"
                size="icon"
                title="More clip actions"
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
      }
    />
  );
}
