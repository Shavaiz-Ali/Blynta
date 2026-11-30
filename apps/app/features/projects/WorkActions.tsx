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
  const [cancelOpen, setCancelOpen] = useState(false);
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
      setCancelOpen(false);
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
              onClick={() => action.mutate("retry")}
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
                setCancelOpen(true);
              }}
            >
              Cancel {item}
            </AppButton>
          )}
        </div>
      )}
      {!cancelOpen && action.error && (
        <p role="alert" className="text-sm text-destructive">
          {action.error.message}
        </p>
      )}
      <AppDialog
        open={cancelOpen}
        onOpenChange={(open) => {
          if (!action.isPending) setCancelOpen(open);
        }}
        title={`Cancel this ${item}?`}
        description="Processing will stop and unused reserved credits will be released."
        pending={action.isPending}
        footer={
          <>
            <AppButton
              variant="outline"
              disabled={action.isPending}
              onClick={() => setCancelOpen(false)}
            >
              Keep processing
            </AppButton>
            <AppButton
              variant="destructive"
              disabled={action.isPending || !work.actions.cancel}
              isLoading={action.isPending}
              onClick={() => action.mutate("cancel")}
            >
              Cancel {item}
            </AppButton>
          </>
        }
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
