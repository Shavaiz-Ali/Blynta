"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ChevronRight,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import scrollbars from "./studio-scrollbars.module.css";
import { AppButton, AppSpinner, AppSkeleton } from "@blynta/ui";
import { AI_EDIT_STAGE_LABEL } from "@blynta/types/contracts";
import { ProposalCard } from "./ProposalCard";
import { ConversationMessage } from "./StudioPanels";
import { conversationItems, followsConversation } from "./conversation";
import { describeChange } from "./presentation";
import type {
  EditingPlan,
  Proposal,
  StudioMessage,
  StudioAsset,
} from "./contracts";

export function StudioConversation({
  messages,
  proposals,
  plan,
  loading,
  generating,
  busy,
  onApprove,
  onSuggest,
  examples = [],
  onCancelGeneration,
  renderApplied,
  children,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  assets,
}: {
  messages: StudioMessage[];
  proposals: Proposal[];
  plan?: EditingPlan;
  loading: boolean;
  generating: boolean;
  busy: boolean;
  onApprove: (id: string, action: "apply" | "reject") => void;
  onSuggest: (text: string) => void;
  examples?: readonly { label: string; prompt: string; Icon: LucideIcon }[];
  onCancelGeneration?: (id: string) => void;
  children?: React.ReactNode;
  renderApplied?: (proposal: Proposal) => React.ReactNode;
  hasOlder?: boolean;
  loadingOlder?: boolean;
  onLoadOlder?: () => Promise<unknown>;
  assets?: StudioAsset[];
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [unread, setUnread] = useState(false);
  const items = conversationItems(messages, proposals);
  const signature =
    items
      .map((i) => `${i.key}:${i.message?.content}:${i.proposal?.status}`)
      .join("|") + generating;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (following.current && scroll.current) {
        scroll.current.scrollTop = scroll.current.scrollHeight;
        setUnread(false);
      } else setUnread(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [signature]);
  const empty = !loading && !items.length && !generating;
  return (
    <div
      id="studio-conversation"
      className="relative order-2 flex min-h-0 flex-1 flex-col"
    >
      <div
        ref={scroll}
        role="log"
        aria-label="Editing conversation"
        aria-live="polite"
        aria-busy={loading || generating}
        className={`${scrollbars.slim} min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3.5 py-3.5 ${empty ? "flex flex-col" : ""}`}
        onScroll={() => {
          const el = scroll.current;
          if (el)
            following.current = followsConversation(
              el.scrollTop,
              el.clientHeight,
              el.scrollHeight,
            );
          if (following.current) setUnread(false);
        }}
      >
        {hasOlder && (
          <AppButton
            variant="ghost"
            size="sm"
            disabled={loadingOlder}
            onClick={async () => {
              const height = scroll.current?.scrollHeight ?? 0;
              following.current = false;
              await onLoadOlder?.();
              requestAnimationFrame(() => {
                if (scroll.current)
                  scroll.current.scrollTop +=
                    scroll.current.scrollHeight - height;
              });
            }}
          >
            {loadingOlder
              ? "Loading earlier messages…"
              : "Load earlier messages"}
          </AppButton>
        )}
        {loading && !items.length ? (
          <div
            role="status"
            aria-label="Loading conversation"
            className="space-y-5"
          >
            <AppSkeleton className="ml-auto h-16 w-4/5" />
            <div className="space-y-2">
              <AppSkeleton className="h-3 w-20" />
              <AppSkeleton className="h-4 w-full" />
              <AppSkeleton className="h-4 w-4/5" />
            </div>
          </div>
        ) : empty ? (
          <div className="mx-auto my-auto w-full max-w-sm space-y-4 py-3 text-center">
            <span className="inline-grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Sparkles aria-hidden="true" className="size-5" />
            </span>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">
                What should we change?
              </h2>
              <p className="text-sm text-muted-foreground">
                Direct your edit using natural language.
              </p>
            </div>
            {!!examples.length && (
              <ul className="space-y-1">
                {examples.map(({ label, prompt, Icon }) => (
                  <li key={prompt}>
                    <AppButton
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      className="h-auto min-h-9 w-full justify-start bg-muted/45 px-2.5 py-1.5 text-start text-xs [&>span]:w-full"
                      contentClassName="w-full whitespace-normal"
                      onClick={() => onSuggest(prompt)}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span className="flex-1">{label}</span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                    </AppButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          items.map((item) => (
            <div key={item.key} className="space-y-3">
              {item.message &&
                !(
                  item.proposal &&
                  item.message.role === "assistant" &&
                  (item.proposal.status === "clarification" ||
                    item.message.content.trim() ===
                      item.proposal.summary.trim())
                ) && (
                  <ConversationMessage
                    role={item.message.role}
                    content={item.message.content}
                  />
                )}
              {item.proposal && (
                <ProposalCard
                  assets={assets}
                  proposal={item.proposal}
                  plan={plan}
                  busy={busy}
                  onApply={() => onApprove(item.proposal!._id, "apply")}
                  onReject={() => onApprove(item.proposal!._id, "reject")}
                  onRespond={() =>
                    document.getElementById("studio-prompt")?.focus()
                  }
                  onRevise={() =>
                    onSuggest(
                      `Revise this suggestion: ${
                        item
                          .proposal!.patch?.changes.map((c) => {
                            const change = describeChange(c, plan);
                            return `${change.title} (${change.detail})`;
                          })
                          .join("; ") || item.proposal!.summary
                      }. `,
                    )
                  }
                />
              )}
              {item.proposal?.status === "applied" &&
                renderApplied?.(item.proposal)}
            </div>
          ))
        )}
        {generating && (
          <p
            role="status"
            className="flex items-center gap-2 py-3 text-sm text-muted-foreground"
          >
            <AppSpinner size="xs" />{" "}
            {AI_EDIT_STAGE_LABEL[
              proposals.findLast((p) => p.status === "generating")?.stage ?? ""
            ] ?? "Submitting your request…"}
            {onCancelGeneration &&
              proposals.some((p) => p.status === "generating") && (
                <AppButton
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onCancelGeneration(
                      proposals.findLast((p) => p.status === "generating")!._id,
                    )
                  }
                >
                  Cancel
                </AppButton>
              )}
          </p>
        )}
        {children}
      </div>
      {unread && (
        <AppButton
          variant="secondary"
          size="sm"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
          onClick={() => {
            if (scroll.current)
              scroll.current.scrollTop = scroll.current.scrollHeight;
            following.current = true;
            setUnread(false);
          }}
        >
          <ArrowDown className="size-4" /> New messages
        </AppButton>
      )}
    </div>
  );
}
