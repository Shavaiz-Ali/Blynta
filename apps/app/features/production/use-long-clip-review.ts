"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { LongClipApproval, LongClipQuote } from "@blynta/types";
import { ApiError } from "@/config/axiosClient";
import { invalidateCurrentUser } from "@/features/billing/queries";

export function useLongClipReview<Input, Quote extends LongClipQuote, Result>({
  estimate,
  submit,
  onSuccess,
}: {
  estimate: (input: Input) => Promise<Quote>;
  submit: (
    input: Input,
    quote: Quote,
    approval: LongClipApproval,
  ) => Promise<Result>;
  onSuccess: (result: Result) => void;
}) {
  const cache = useQueryClient();
  const [review, setReview] = useState<{ input: Input; quote: Quote }>();
  const [conflict, setConflict] = useState<string>();
  const [checking, setChecking] = useState(false);
  const operation = useRef<{ key: string; id: string }>(undefined);
  const submitting = useRef(false);
  const estimating = useRef(false);
  const estimateMutation = useMutation({
    mutationFn: estimate,
    onSuccess: (quote, input) => {
      setConflict(undefined);
      setReview({ input, quote });
    },
    onSettled: () => {
      estimating.current = false;
    },
  });
  const submission = useMutation({
    mutationFn: async ({ input, quote }: { input: Input; quote: Quote }) => {
      const key = JSON.stringify([
        input,
        quote.sourceSeconds,
        quote.totalCredits,
        quote.pricingVersion,
      ]);
      if (operation.current?.key !== key) {
        operation.current = { key, id: crypto.randomUUID() };
      }
      return submit(input, quote, {
        operationId: operation.current.id,
        pricingVersion: quote.pricingVersion,
        authorizedCredits: quote.totalCredits,
      });
    },
    onSuccess: (result) => {
      setReview(undefined);
      operation.current = undefined;
      onSuccess(result);
    },
    onSettled: () => {
      void invalidateCurrentUser(cache);
    },
  });

  return {
    quote: review?.quote,
    estimating: estimateMutation.isPending,
    submitting: submission.isPending || checking,
    checking,
    estimateError: estimateMutation.error?.message,
    submissionError: conflict ?? submission.error?.message,
    resetEstimate() {
      if (!estimating.current) estimateMutation.reset();
    },
    request(input: Input) {
      if (estimating.current || submitting.current) return;
      estimating.current = true;
      submission.reset();
      estimateMutation.mutate(input);
    },
    dismiss() {
      if (submitting.current || estimating.current) return;
      setReview(undefined);
    },
    async approve() {
      if (
        !review ||
        !review.quote.canProceed ||
        submitting.current ||
        estimating.current
      )
        return;
      submitting.current = true;
      setConflict(undefined);
      try {
        await submission.mutateAsync(review);
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 409 &&
          /review the current credit estimate/i.test(error.message)
        ) {
          setChecking(true);
          try {
            const quote = await estimate(review.input);
            setReview({ input: review.input, quote });
            setConflict(
              "Your estimate changed. Review the updated credits before continuing.",
            );
          } catch (refreshError) {
            setConflict(
              refreshError instanceof Error
                ? refreshError.message
                : "Couldn’t refresh the estimate.",
            );
          }
        }
      } finally {
        setChecking(false);
        submitting.current = false;
      }
    },
  };
}
