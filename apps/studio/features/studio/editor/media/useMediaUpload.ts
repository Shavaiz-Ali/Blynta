"use client";
import { useRef, useState } from "react";
import { showProgressToast, toast } from "@blynta/ui/primitives/sonner";
import { useEditor } from "../hooks/useEditor";
import { uploadMedia } from "../../projects/media";

export function useMediaUpload() {
  const e = useEditor();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function upload(file?: File, addToTimeline = false) {
    if (!file || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const id = showProgressToast("Uploading media…", {
      description: file.name,
    });
    try {
      const asset = await uploadMedia(e.projectId, file, (phase) => {
        if (phase === "processing")
          showProgressToast("Processing media…", {
            id,
            description: file.name,
          });
      });
      e.edit((doc) => ({ ...doc, assets: [...doc.assets, asset] }));
      if (addToTimeline) e.add(asset);
      await e.refreshMedia();
      toast.success("Media added", {
        id,
        icon: undefined,
        description: file.name,
        duration: 6000,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not upload this file.";
      setError(message);
      toast.error("Could not finish adding media", {
        id,
        icon: undefined,
        description: message,
        duration: 10000,
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { upload, busy, error };
}
