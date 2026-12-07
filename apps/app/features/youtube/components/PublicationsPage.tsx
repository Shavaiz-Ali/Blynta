"use client";

import { PageHeading } from "@/components/layout/PageHeading";
import * as React from "react";
import Link from "next/link";
import { PageContent } from "@/components/layout/PageContent";

import { useUserPublications, useRetryPublication } from "../queries";
import { ClipPublication, PublicationStatus } from "../types";
import {
  AppButton,
  AppCard,
  AppDialog,
  AppInput,
  AppStatusBadge,
  AppTabs,
} from "@blynta/ui";
import { toast } from "sonner";
import {
  Search,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  Share2,
  Film,
  Lock,
  Globe,
  EyeOff,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*                            Status Helper Badge                             */
/* -------------------------------------------------------------------------- */

function PublicationStatusBadge({ status }: { status: PublicationStatus }) {
  switch (status) {
    case "published":
      return (
        <AppStatusBadge
          tone="success"
          icon={<CheckCircle2 aria-hidden="true" />}
        >
          Published
        </AppStatusBadge>
      );
    case "uploading":
    case "processing":
      return (
        <AppStatusBadge tone="warning">
          <span className="capitalize">{status}</span>
        </AppStatusBadge>
      );
    case "queued":
      return (
        <AppStatusBadge tone="info" icon={<Clock aria-hidden="true" />}>
          Queued
        </AppStatusBadge>
      );
    case "failed":
      return (
        <AppStatusBadge
          tone="destructive"
          icon={<AlertTriangle aria-hidden="true" />}
        >
          Failed
        </AppStatusBadge>
      );
    default:
      return null;
  }
}

function PrivacyBadge({ privacy }: { privacy?: string }) {
  switch (privacy) {
    case "public":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
          <Globe className="h-3 w-3" /> Public
        </span>
      );
    case "unlisted":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
          <EyeOff className="h-3 w-3" /> Unlisted
        </span>
      );
    case "private":
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
          <Lock className="h-3 w-3" /> Private
        </span>
      );
  }
}

/* -------------------------------------------------------------------------- */
/*                          Single Publication Card                           */
/* -------------------------------------------------------------------------- */

function PublicationCard({ pub }: { pub: ClipPublication }) {
  const [retryOpen, setRetryOpen] = React.useState(false);
  const retryButton = React.useRef<HTMLButtonElement>(null);
  const retryMutation = useRetryPublication(pub.jobId, pub.clipId);

  const formattedDate = pub.publishedAt
    ? new Date(pub.publishedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date(pub.createdAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

  const watchUrl =
    pub.externalUrl ||
    (pub.externalId ? `https://youtube.com/shorts/${pub.externalId}` : null);

  return (
    <article className="px-4 py-4 sm:px-5">
      <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{pub.title}</h3>
          {pub.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {pub.description}
            </p>
          )}
        </div>
        <div className="space-y-1.5 text-xs text-muted-foreground">
          <PublicationStatusBadge status={pub.status} />
          <p className="tabular-nums">{formattedDate}</p>
          <PrivacyBadge privacy={pub.privacyStatus} />
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {pub.status === "failed" && (
            <AppButton
              ref={retryButton}
              variant="outline"
              size="sm"
              isLoading={retryMutation.isPending}
              onClick={() => setRetryOpen(true)}
              icon={<RotateCcw className="size-3.5" />}
            >
              Retry
            </AppButton>
          )}
          {pub.status === "published" && watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium hover:bg-muted"
            >
              Watch on YouTube{" "}
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
      {pub.status === "failed" && pub.error && (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 text-xs text-destructive"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />{" "}
          {pub.error}
        </p>
      )}
      <AppDialog
        open={retryOpen}
        onOpenChange={setRetryOpen}
        finalFocus={retryButton}
        title="Retry this publication?"
        description={`Blynta will try to upload “${pub.title}” to YouTube again using its saved settings.`}
        confirmation={{
          variant: "retry",
          label: "Retry",
          disabled: pub.status !== "failed",
          errorMessage: "Could not retry publication",
          onConfirm: async () => {
            await retryMutation.mutateAsync(pub._id);
            toast.success("Publication queued for upload");
          },
        }}
      />
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Main Page Component                             */
/* -------------------------------------------------------------------------- */

export function PublicationsPage() {
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState<string>("");

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useUserPublications({
    status: statusFilter === "all" ? undefined : statusFilter,
    search: search.trim() ? search.trim() : undefined,
  });

  const publications = response?.publications || [];

  return (
    <PageContent>
      <div className="max-w-3xl space-y-6 pb-16">
        <PageHeading
          title="Publications"
          description="Review your YouTube publishing activity."
          actions={
            <div className="flex flex-wrap gap-2">
              <AppButton
                nativeButton={false}
                role="link"
                render={<Link href="/my-clips" />}
                variant="outline"
                icon={<Film aria-hidden="true" />}
              >
                My Clips
              </AppButton>
              <AppButton
                nativeButton={false}
                role="link"
                render={<Link href="/social-accounts" />}
                variant="outline"
                icon={<Share2 aria-hidden="true" />}
              >
                Social Accounts
              </AppButton>
            </div>
          }
        />

        {/* ── Filter Bar ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
          {/* Status Tabs */}
          <AppTabs
            value={statusFilter}
            onValueChange={setStatusFilter}
            size="sm"
            tabs={[
              { value: "all", label: "All" },
              { value: "published", label: "Published" },
              { value: "uploading", label: "In Progress" },
              { value: "failed", label: "Failed" },
            ]}
          />

          {/* Search */}
          <AppInput
            type="search"
            aria-label="Search publications"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search publications..."
            prefixIcon={<Search className="size-4" aria-hidden="true" />}
            wrapperClassName="sm:w-64"
          />
        </div>

        {/* ── Content ── */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <AppCard
                key={i}
                className="rounded-lg border-border/70 p-5 space-y-3 animate-pulse"
                useDefaultClasses={false}
                contentClassName="p-0 flex flex-col w-full space-y-3"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="h-4 w-32 bg-muted rounded" />
                  <div className="h-5 w-20 bg-muted rounded" />
                </div>
                <div className="h-5 w-3/4 bg-muted rounded" />
                <div className="h-3 w-1/2 bg-muted rounded" />
              </AppCard>
            ))}
          </div>
        ) : isError ? (
          <AppCard
            className="rounded-lg border-destructive/30 bg-destructive/5 p-6 text-center"
            useDefaultClasses={false}
            contentClassName="p-0 flex flex-col items-center justify-center space-y-3 w-full"
          >
            <div className="p-2.5 rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              Failed to load publications
            </p>
            <p className="text-xs text-muted-foreground max-w-sm">
              An error occurred while fetching your publications. Please check
              your connection and try again.
            </p>
            <AppButton
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="rounded-lg text-xs"
            >
              Retry
            </AppButton>
          </AppCard>
        ) : publications.length === 0 ? (
          <AppCard
            className="rounded-lg border-border/70 bg-card p-10 sm:p-14 text-center"
            useDefaultClasses={false}
            contentClassName="p-0 flex flex-col items-center justify-center space-y-4 w-full"
          >
            <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">
                No publications found
              </h3>
              <p className="text-xs text-muted-foreground max-w-md">
                {search || statusFilter !== "all"
                  ? "No publications matched your current filter. Try resetting search or filter options."
                  : "You haven't published any clips yet. Select a generated clip from My Clips and publish directly to YouTube Shorts."}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Link href="/my-clips">
                <AppButton
                  variant="default"
                  size="sm"
                  icon={<Film className="h-3.5 w-3.5" />}
                  className="rounded-lg h-8 text-xs font-semibold shadow-xs"
                >
                  Browse My Clips
                </AppButton>
              </Link>
              <Link href="/social-accounts">
                <AppButton
                  variant="outline"
                  size="sm"
                  icon={<Share2 className="h-3.5 w-3.5" />}
                  className="rounded-lg h-8 text-xs font-semibold"
                >
                  Connect Social Accounts
                </AppButton>
              </Link>
            </div>
          </AppCard>
        ) : (
          <div className="divide-y rounded-lg border bg-card">
            {publications.map((pub) => (
              <PublicationCard key={pub._id} pub={pub} />
            ))}
          </div>
        )}
      </div>
    </PageContent>
  );
}
