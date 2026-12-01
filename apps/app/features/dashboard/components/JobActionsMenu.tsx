"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ellipsis } from "lucide-react";
import { Job, JobStatus, useDeleteJob, useRetryJob } from "@/features/jobs";
import { AppDialog } from "@blynta/ui";
import { AppButton } from "@blynta/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  MoreVerticalIcon,
  ArrowRightIcon,
  RefreshCwIcon,
  TrashIcon,
} from "../icons";

export interface JobActionsMenuProps {
  job: Job;
  menuPlacement?: "top" | "bottom";
  className?: string;
  projectLabel?: string;
}

export function JobActionsMenu({
  job,
  menuPlacement = "bottom",
  className,
  projectLabel,
}: JobActionsMenuProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [retryOpen, setRetryOpen] = React.useState(false);
  const menuTrigger = React.useRef<HTMLButtonElement>(null);

  const deleteJob = useDeleteJob();
  const retryJob = useRetryJob();

  const jobId = job._id || job.id;
  const canDelete =
    [JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED].includes(
      job.status,
    ) && job.deletionAvailable !== false;
  const isFailed = job.status === JobStatus.FAILED;

  const handleDelete = () => {
    deleteJob.mutate(jobId, {
      onSuccess: () => {
        toast.success("Job deleted.");
        setDeleteOpen(false);
      },
      onError: (err) => {
        toast.error(err?.message || "Failed to delete job.");
      },
    });
  };

  const handleRetry = () => {
    retryJob.mutate(jobId, {
      onSuccess: () => {
        toast.success("Job re-queued for processing");
        setRetryOpen(false);
      },
      onError: (err) => {
        toast.error(err?.message || "Failed to retry job");
      },
    });
  };

  return (
    <div
      className={cn("relative", className)}
      onClick={(e) => e.stopPropagation()}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <AppButton
              ref={menuTrigger}
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
              aria-label={projectLabel ?? "More options"}
            >
              {projectLabel ? (
                <Ellipsis className="h-4 w-4" aria-hidden="true" />
              ) : (
                <MoreVerticalIcon className="h-4 w-4" />
              )}
            </AppButton>
          }
        />

        <DropdownMenuContent
          align="end"
          side={menuPlacement}
          sideOffset={4}
          className="w-40 rounded-xl p-1.5"
        >
          <DropdownMenuItem
            className="rounded-lg text-xs font-medium cursor-pointer"
            onClick={() => router.push(`/my-clips/${jobId}`)}
          >
            <ArrowRightIcon className="h-3.5 w-3.5 text-primary" />
            <span>View Clips</span>
          </DropdownMenuItem>

          {isFailed && (
            <DropdownMenuItem
              className="rounded-lg text-xs font-medium text-chart-2 focus:text-chart-2 cursor-pointer"
              disabled={retryJob.isPending}
              onClick={() => setRetryOpen(true)}
            >
              <RefreshCwIcon
                className={cn(
                  "h-3.5 w-3.5",
                  retryJob.isPending && "animate-spin",
                )}
              />
              <span>Retry Job</span>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem
            variant="destructive"
            disabled={!canDelete}
            className="rounded-lg text-xs font-medium cursor-pointer"
            onClick={() => setDeleteOpen(true)}
          >
            <TrashIcon className="h-3.5 w-3.5 text-destructive" />
            <span>Delete</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AppDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        finalFocus={menuTrigger}
        size="sm"
        title="Delete this job?"
        description="This will permanently delete this job and all its clips. This cannot be undone."
        pending={deleteJob.isPending}
        confirmation={{
          variant: "destructive",
          label: "Delete job",
          onConfirm: handleDelete,
          closeOnSuccess: false,
        }}
      />
      <AppDialog
        open={retryOpen}
        onOpenChange={setRetryOpen}
        finalFocus={menuTrigger}
        title="Retry processing?"
        description="Queue this job for another processing attempt."
        pending={retryJob.isPending}
        confirmation={{
          variant: "retry",
          label: "Retry",
          onConfirm: handleRetry,
          closeOnSuccess: false,
          disabled: !isFailed,
        }}
      />
    </div>
  );
}
