"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { EditComposition, EditingPlan } from "./contracts";
import { studioError, useSaveComposition } from "./queries";

interface DraftHistory {
  base: EditingPlan;
  value: EditComposition;
  undo: EditComposition[];
  redo: EditComposition[];
}

export function useCompositionDraft(
  plan: EditingPlan | undefined,
  planId: string,
) {
  const save = useSaveComposition(planId);
  const lock = useRef(false);
  const [history, setHistory] = useState<DraftHistory>();
  const dirty = !!history && history.value !== history.base.plan;
  const current =
    history && (dirty || history.base.revision === plan?.revision)
      ? history
      : undefined;
  const composition = current?.value ?? plan?.plan;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit(change: (value: EditComposition) => EditComposition) {
    if (!plan || lock.current) return;
    const draft = current ?? {
      base: plan,
      value: plan.plan,
      undo: [],
      redo: [],
    };
    const value = change(draft.value);
    if (value === draft.value) return;
    setHistory({
      ...draft,
      value,
      undo: [...draft.undo, draft.value],
      redo: [],
    });
  }

  function undo() {
    if (lock.current || !current?.undo.length) return;
    setHistory({
      ...current,
      value: current.undo[current.undo.length - 1],
      undo: current.undo.slice(0, -1),
      redo: [current.value, ...current.redo],
    });
  }

  function redo() {
    if (lock.current || !current?.redo.length) return;
    setHistory({
      ...current,
      value: current.redo[0],
      undo: [...current.undo, current.value],
      redo: current.redo.slice(1),
    });
  }

  function recordApplied(result: EditingPlan, previous: EditingPlan) {
    const undo =
      current?.base.revision === previous.revision ? current.undo : [];
    setHistory({
      base: result,
      value: result.plan,
      undo: [...undo, previous.plan],
      redo: [],
    });
  }

  async function commit() {
    if (!dirty || !current || lock.current) return;
    if (current.base.revision !== plan?.revision) {
      toast.error(
        "Another session changed this clip. Discard your draft before editing the new revision.",
      );
      return;
    }
    lock.current = true;
    try {
      const result = await save.mutateAsync({
        revision: current.base.revision,
        plan: current.value,
      });
      setHistory({ ...current, base: result, value: result.plan });
      toast.success("Changes saved.");
      return result;
    } catch (error) {
      toast.error(studioError(error));
    } finally {
      lock.current = false;
    }
  }

  return {
    composition,
    dirty,
    saving: save.isPending,
    canUndo: !!current?.undo.length,
    canRedo: !!current?.redo.length,
    edit,
    undo,
    redo,
    commit,
    discard: () => setHistory(undefined),
    recordApplied,
  };
}
