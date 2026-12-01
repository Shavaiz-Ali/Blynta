"use client";

import { AppDialog } from "@blynta/ui";
import { Unlink } from "lucide-react";

export interface DisconnectYouTubeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelTitle?: string;
  isPending: boolean;
  onConfirm: () => Promise<unknown>;
}

export function DisconnectYouTubeDialog({
  open,
  onOpenChange,
  channelTitle,
  isPending,
  onConfirm,
}: DisconnectYouTubeDialogProps) {
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={isPending}
      title="Disconnect YouTube channel?"
      description={
        <span>
          You will no longer be able to publish clips directly to{" "}
          <strong className="text-foreground font-semibold">
            {channelTitle || "this channel"}
          </strong>{" "}
          from Blynta. Your existing clips and publications on YouTube will not
          be deleted or modified.
        </span>
      }
      confirmation={{
        variant: "destructive",
        label: "Disconnect channel",
        icon: <Unlink aria-hidden="true" />,
        onConfirm,
        closeOnSuccess: false,
        errorMessage: "Could not disconnect YouTube.",
      }}
    />
  );
}
