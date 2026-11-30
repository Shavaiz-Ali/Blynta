"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { LongClipQuote } from "@blynta/types";
import { ApiError } from "@/config/axiosClient";
import { invalidateCurrentUser } from "@/features/billing/queries";
import { needsNewQuote } from "./approval";

type ApprovedRequest<Input, Quote, Body> = {
  input: Input;
  quote: Quote;
  body: Body;
  ambiguous: boolean;
};

export function useProjectApproval<
  Input,
  Quote extends { billing: LongClipQuote },
  Body,
  Result,
>({
  estimate,
  approve,
  submit,
  onSuccess,
}: {
  estimate: (input: Input) => Promise<Quote>;
  approve: (input: Input, quote: Quote, operationId: string) => Body;
  submit: (body: Body) => Promise<Result>;
  onSuccess: (result: Result) => void;
}) {
  const cache = useQueryClient();
  const pending = useRef(false);
  const saved = useRef<ApprovedRequest<Input, Quote, Body>>(undefined);
  const [review, setReview] = useState<ApprovedRequest<Input, Quote, Body>>();
  const [phase, setPhase] = useState<"estimate" | "submit" | "refresh">();
  const [estimateError, setEstimateError] = useState<string>();
  const [submissionError, setSubmissionError] = useState<string>();
  const [quoteExpired, setQuoteExpired] = useState(false);

  async function fetchQuote(input: Input) {
    const quote = await estimate(input);
    const request = {
      input,
      quote,
      body: approve(input, quote, crypto.randomUUID()),
      ambiguous: false,
    };
    saved.current = request;
    setReview(request);
  }

  return {
    review,
    estimating: phase === "estimate",
    submitting: phase === "submit" || phase === "refresh",
    checking: phase === "refresh",
    estimateError,
    submissionError,
    quoteExpired,
    invalidate() {
      if (pending.current) return;
      saved.current = undefined;
      setReview(undefined);
      setEstimateError(undefined);
      setSubmissionError(undefined);
      setQuoteExpired(false);
    },
    dismiss() {
      if (pending.current) return;
      setReview(undefined);
    },
    async request(input: Input) {
      if (pending.current) return;
      if (
        saved.current?.ambiguous &&
        JSON.stringify(input) === JSON.stringify(saved.current.input)
      ) {
        setReview(saved.current);
        return;
      }
      pending.current = true;
      setPhase("estimate");
      setEstimateError(undefined);
      setSubmissionError(undefined);
      setQuoteExpired(false);
      try {
        await fetchQuote(input);
      } catch (error) {
        setEstimateError(
          error instanceof Error
            ? error.message
            : "The estimate could not be loaded. Try again.",
        );
      } finally {
        pending.current = false;
        setPhase(undefined);
      }
    },
    async confirm() {
      if (!review || pending.current || quoteExpired) return;
      const { billing } = review.quote;
      if (
        !review.ambiguous &&
        (!billing.enabled ||
          !billing.canProceed ||
          billing.totalCredits > billing.available)
      )
        return;
      pending.current = true;
      setPhase("submit");
      setSubmissionError(undefined);
      let result: Result;
      try {
        result = await submit(review.body);
      } catch (error) {
        if (
          error instanceof ApiError &&
          needsNewQuote(error.status, error.message)
        ) {
          saved.current = undefined;
          setPhase("refresh");
          try {
            await fetchQuote(review.input);
            setSubmissionError(
              "The estimate changed. Review the updated credits before continuing.",
            );
          } catch (refreshError) {
            setQuoteExpired(true);
            setSubmissionError(
              `${refreshError instanceof Error ? refreshError.message : "The estimate could not be refreshed."} Close this review and request a new estimate.`,
            );
          }
        } else if (
          !(error instanceof ApiError) ||
          error.status === undefined ||
          error.status >= 500 ||
          error.status === 408
        ) {
          const request = { ...review, ambiguous: true };
          saved.current = request;
          setReview(request);
          setSubmissionError(
            "The server didn’t confirm the request. Try again to check the same submission.",
          );
        } else {
          setSubmissionError(error.message);
        }
        return;
      } finally {
        pending.current = false;
        setPhase(undefined);
        void invalidateCurrentUser(cache);
      }
      saved.current = undefined;
      setReview(undefined);
      onSuccess(result);
    },
  };
}
