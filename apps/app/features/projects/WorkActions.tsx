"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AppButton, AppDialog } from "@blynta/ui";
import { toast } from "@blynta/ui/primitives/sonner";
import type { Project, ProjectClip } from "@blynta/api-client";
import { projectsApi } from "@/config/axiosClient";
import {
  projectKeys,
  refreshProject,
  updateProject,
  updateProjectClip,
} from "./queries";

export function WorkActions({
  work,
  item,
}: {
  work: Project | ProjectClip;
  item: string;
}) {
  const cache = useQueryClient();
  const [intent, setIntent] = useState<"retry" | "cancel">();
  const projectId = "projectId" in work ? work.projectId : work.id;
  const action = useMutation({
    mutationFn: async (
      intent: "retry" | "cancel",
    ): Promise<Project | ProjectClip> => {
      if ("projectId" in work) {
        return intent === "retry"
          ? projectsApi.retryClip(projectId, work.id, work.attempt)
          : projectsApi.cancelClip(projectId, work.id);
      }
      return intent === "retry"
        ? projectsApi.retry(projectId, work.attempt)
        : projectsApi.cancel(projectId);
    },
    onSuccess: async (result, intent) => {
      if ("projectId" in result) await updateProjectClip(cache, result);
      else await updateProject(cache, result);
      setIntent(undefined);
      toast.success(
        intent === "retry" ? "Retry requested." : "Cancellation requested.",
      );
    },
    onError: () => {
      refreshProject(cache, projectId);
      if ("projectId" in work) {
        void cache.invalidateQueries({
          queryKey: projectKeys.clip(projectId, work.id),
        });
      }
    },
  });
  return (
    <>
      {(work.actions.retry || work.actions.cancel) && (
        <div className="flex flex-wrap gap-2">
          {work.actions.retry && (
            <AppButton
              variant="outline"
              size="sm"
              disabled={action.isPending}
              isLoading={action.isPending && action.variables === "retry"}
              onClick={() => {
                action.reset();
                setIntent("retry");
              }}
            >
              Retry {item}
            </AppButton>
          )}
          {work.actions.cancel && (
            <AppButton
              variant="ghost"
              size="sm"
              disabled={action.isPending}
              onClick={() => {
                action.reset();
                setIntent("cancel");
              }}
            >
              Cancel {item}
            </AppButton>
          )}
        </div>
      )}
      {!intent && action.error && (
        <p role="alert" className="text-sm text-destructive">
          {action.error.message}
        </p>
      )}
      <AppDialog
        open={!!intent}
        onOpenChange={(open) => {
          if (!open && !action.isPending) setIntent(undefined);
        }}
        title={
          intent === "retry" ? `Retry this ${item}?` : `Cancel this ${item}?`
        }
        description={
          intent === "retry"
            ? "This requests another processing attempt for the same source."
            : "Processing will stop and unused reserved credits will be released."
        }
        pending={action.isPending}
        confirmation={{
          variant: intent === "retry" ? "retry" : "stop",
          label: intent === "retry" ? "Retry" : "Cancel process",
          cancelLabel: intent === "cancel" ? "Keep processing" : undefined,
          disabled: !intent || !work.actions[intent],
          onConfirm: () => intent && action.mutateAsync(intent),
          closeOnSuccess: false,
        }}
      >
        {action.error && (
          <p role="alert" className="text-sm text-destructive">
            {action.error.message}
          </p>
        )}
      </AppDialog>
    </>
  );
}
