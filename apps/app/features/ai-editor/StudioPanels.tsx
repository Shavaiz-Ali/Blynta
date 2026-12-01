"use client";
import { Sparkles, UserRound } from "lucide-react";

export function ConversationMessage({
  role,
  content,
}: {
  role: string;
  content: string;
}) {
  const user = role === "user";
  const Icon = user ? UserRound : Sparkles;
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span
        className={`grid size-7 shrink-0 place-items-center rounded-full ${user ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}
      >
        <Icon className="size-3.5" aria-hidden="true" />
      </span>
      <p
        className={`min-w-0 flex-1 whitespace-pre-wrap break-words px-2.5 py-1.5 text-sm leading-5 ${user ? "rounded-lg bg-muted/60" : ""}`}
      >
        <span className="sr-only">{user ? "You: " : "Blynta: "}</span>
        {content}
      </p>
    </div>
  );
}
