"use client";

import Image from "next/image";
import { AppButton, AppQueryState, AppSpinner } from "@blynta/ui";
import { Check, ExternalLink, RefreshCw, Unlink } from "lucide-react";
import { YouTubeIcon } from "@/features/dashboard/icons";
import { useYouTubeStatus, useConnectYouTube } from "../queries";

export function ConnectedYouTubeCard({
  onOpenDisconnect,
}: {
  onOpenDisconnect: () => void;
}) {
  const status = useYouTubeStatus();
  const connect = useConnectYouTube({
    onSuccess: ({ url }) => {
      if (url) window.location.assign(url);
    },
  });
  const channel = status.data?.connected ? status.data.channel : undefined;

  if (status.isLoading) {
    return (
      <div
        role="status"
        className="flex min-h-24 items-center gap-2 rounded-lg border bg-card p-5 text-sm text-muted-foreground"
      >
        <AppSpinner size="xs" /> Checking YouTube connection…
      </div>
    );
  }
  if (status.isError) {
    return (
      <AppQueryState
        title="Couldn’t load YouTube connection"
        description={
          status.error?.message ?? "Try checking the connection again."
        }
        onRetry={() => void status.refetch()}
        retrying={status.isFetching}
      />
    );
  }

  return (
    <section
      className="divide-y rounded-lg border bg-card"
      aria-labelledby="youtube-connection"
    >
      <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <YouTubeIcon className="size-5 shrink-0 text-muted-foreground" />
        <h2 id="youtube-connection" className="flex-1 text-sm font-semibold">
          YouTube
        </h2>
        {channel && (
          <span className="inline-flex items-center gap-1 text-xs text-success">
            <Check className="size-3.5" /> Connected
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          {channel?.thumbnail && (
            <Image
              src={channel.thumbnail}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="size-10 shrink-0 rounded-md border object-cover"
            />
          )}
          <div className="min-w-0">
            <p className="break-words text-sm font-medium">
              {channel?.title ?? "No channel connected"}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {channel
                ? "Available for Shorts publishing."
                : "Connect a channel to publish your clips."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {channel && (
            <>
              <a
                href={`https://youtube.com/channel/${encodeURIComponent(channel.id)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-muted"
              >
                View channel <ExternalLink className="size-3" />
              </a>
              <AppButton
                variant="ghost"
                size="icon"
                onClick={() => void status.refetch()}
                isLoading={status.isFetching}
                aria-label="Refresh connection status"
              >
                <RefreshCw className="size-4" />
              </AppButton>
              <AppButton
                variant="outline"
                size="sm"
                onClick={onOpenDisconnect}
                icon={<Unlink className="size-3.5" />}
              >
                Disconnect
              </AppButton>
            </>
          )}
          <AppButton
            variant={channel ? "outline" : "default"}
            onClick={() => connect.mutate()}
            isLoading={connect.isPending}
          >
            {channel ? "Reconnect" : "Connect YouTube"}
          </AppButton>
        </div>
      </div>
      {connect.error && (
        <p role="alert" className="px-4 py-3 text-sm text-destructive">
          {connect.error.message}
        </p>
      )}
    </section>
  );
}
