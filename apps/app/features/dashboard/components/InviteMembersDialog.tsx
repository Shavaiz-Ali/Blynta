"use client";

import * as React from "react";
import { toast } from "sonner";
import { AppDialog } from "@blynta/ui";
import { AppButton } from "@blynta/ui";
import { AppInput } from "@blynta/ui";
import { AppSpinner } from "@blynta/ui";
import { UserPlusIcon, CheckCircleIcon, CopyIcon, GiftIcon } from "../icons";
import { useCurrentUser, useSendReferralInvite } from "@/features/auth";

export interface InviteMembersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus?: React.ComponentProps<typeof AppDialog>["finalFocus"];
}

export function InviteMembersDialog({
  open,
  onOpenChange,
  returnFocus,
}: InviteMembersDialogProps) {
  const [email, setEmail] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const formId = React.useId();
  const linkId = React.useId();
  const { data: profile, isLoading: isProfileLoading } = useCurrentUser();

  const sendInviteMutation = useSendReferralInvite({
    onSuccess: () => {
      toast.success(`Invitation queued for ${email.trim()}.`);
      setEmail("");
      onOpenChange(false);
    },
    onError: (err) => {
      const message =
        err?.message || "Failed to send invitation. Please try again.";
      toast.error(message);
    },
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const referralLink = profile?.referralCode
    ? `${origin}/signup?ref=${profile.referralCode}`
    : "";

  const isLinkLoading = isProfileLoading;

  function handleSendInvite(e?: React.FormEvent) {
    e?.preventDefault();
    const targetEmail = email.trim();
    if (!targetEmail || sendInviteMutation.isPending) return;

    sendInviteMutation.mutate(targetEmail);
  }

  async function handleCopyLink() {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success("Referral invite link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(
        "Couldn’t copy the link. You can select and copy it manually.",
      );
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      finalFocus={returnFocus}
      size="md"
      title="Invite & Earn Bonus Credits"
      description="Invite fellow creators to Blynta and earn extra video generation credits."
      footer={
        <div className="flex w-full justify-between items-center gap-2">
          <AppButton
            variant="outline"
            size="sm"
            type="button"
            onClick={handleCopyLink}
            disabled={!referralLink}
            icon={
              isLinkLoading ? (
                <AppSpinner size="xs" />
              ) : copied ? (
                <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <CopyIcon className="h-3.5 w-3.5 text-muted-foreground" />
              )
            }
          >
            {isLinkLoading
              ? "Loading link..."
              : copied
                ? "Link Copied!"
                : "Copy Link"}
          </AppButton>
          <AppButton
            size="sm"
            type="submit"
            form={formId}
            isLoading={sendInviteMutation.isPending}
            disabled={!email.trim() || sendInviteMutation.isPending}
            icon={<UserPlusIcon className="h-3.5 w-3.5" />}
          >
            Send Invite
          </AppButton>
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={handleSendInvite}
        className="flex flex-col gap-4 py-2"
      >
        {/* ── Bonus Credits Banner ── */}
        <div className="flex items-start gap-3 rounded-xl bg-primary/10 border border-primary/20 p-3 text-xs">
          <GiftIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-foreground">
              Give 2 credits, get 3 credits
            </p>
            <p className="text-muted-foreground leading-relaxed">
              When someone signs up using your link, you’ll earn{" "}
              <strong>3 bonus credits</strong> and they’ll get{" "}
              <strong>2 bonus credits</strong> to create clips.
            </p>
          </div>
        </div>

        {/* ── Email Invite Input ── */}
        <AppInput
          label="Send an email invite"
          placeholder="colleague@company.com"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
        />

        {/* ── Shareable Invite Link ── */}
        <div className="space-y-1.5">
          <label
            htmlFor={linkId}
            className="text-xs font-semibold text-foreground"
          >
            Or share your invite link
          </label>
          <div className="flex items-center gap-2 relative">
            {isLinkLoading ? (
              <div className="flex-1 flex items-center gap-2 h-9 rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-xs text-muted-foreground animate-pulse">
                <AppSpinner size="xs" />
                <span>Generating your referral link...</span>
              </div>
            ) : referralLink ? (
              <input
                id={linkId}
                type="text"
                readOnly
                value={referralLink}
                className="min-w-0 flex-1 select-all rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                Referral link unavailable.
              </p>
            )}
          </div>
        </div>
      </form>
    </AppDialog>
  );
}
