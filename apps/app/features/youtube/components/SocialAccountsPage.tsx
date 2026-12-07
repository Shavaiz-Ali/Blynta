"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import * as React from "react";
import { PageContent } from "@/components/layout/PageContent";

import { useYouTubeStatus, useDisconnectYouTube } from "../queries";
import { toast } from "sonner";

import { ConnectedYouTubeCard } from "./ConnectedYouTubeCard";
import { DisconnectYouTubeDialog } from "./DisconnectYouTubeDialog";

export function SocialAccountsPage() {
  const { data: status } = useYouTubeStatus();
  const [disconnectModalOpen, setDisconnectModalOpen] = React.useState(false);

  const disconnectMutation = useDisconnectYouTube({
    onSuccess: () => {
      setDisconnectModalOpen(false);
      toast.success("YouTube channel disconnected successfully");
    },
  });

  return (
    <PageContent>
      <div className="max-w-3xl space-y-6 pb-16">
        <PageHeading
          title="Connected accounts"
          description="Manage the YouTube channel Blynta uses for publishing."
        />

        {/* ── Section: Connected Accounts / Available Channel Hero ── */}
        <div className="space-y-2.5 w-full">
          <ConnectedYouTubeCard
            onOpenDisconnect={() => {
              disconnectMutation.reset();
              setDisconnectModalOpen(true);
            }}
          />
        </div>
      </div>

      {/* ── Disconnect Confirmation Dialog ── */}
      <DisconnectYouTubeDialog
        open={disconnectModalOpen}
        onOpenChange={setDisconnectModalOpen}
        channelTitle={status?.channel?.title}
        isPending={disconnectMutation.isPending}
        onConfirm={() => disconnectMutation.mutateAsync()}
      />
    </PageContent>
  );
}
