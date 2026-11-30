import type {
  CreditApproval,
  ProjectCreateInput,
  ProjectEstimate,
  ProjectEstimateInput,
} from "@blynta/api-client";
import type { LongClipQuote } from "@blynta/types";

export function creditApproval(
  billing: LongClipQuote,
  operationId: string,
): CreditApproval {
  return {
    operationId,
    authorizedCredits: billing.totalCredits,
    pricingVersion: billing.pricingVersion,
  };
}

export function projectApproval(
  { sourceUrl, durationRange, settings }: ProjectEstimateInput,
  { billing }: ProjectEstimate,
  operationId: string,
): ProjectCreateInput {
  const approval = {
    ...creditApproval(billing, operationId),
    sourceSeconds: billing.sourceSeconds,
  };
  if (durationRange === "short") {
    return {
      sourceUrl,
      durationRange,
      settings,
      approval: { ...approval, maxOutputSeconds: billing.maxOutputSeconds },
    };
  }
  if (billing.maxOutputSeconds !== 0) {
    throw new Error(
      "The analysis estimate included an unexpected export budget. Request a new estimate.",
    );
  }
  return {
    sourceUrl,
    durationRange,
    settings,
    approval: { ...approval, maxOutputSeconds: billing.maxOutputSeconds },
  };
}

export function needsNewQuote(status: number | undefined, message: string) {
  return (
    status === 402 ||
    (status === 409 &&
      /credit estimate|review a new estimate|insufficient credits/i.test(
        message,
      ))
  );
}
