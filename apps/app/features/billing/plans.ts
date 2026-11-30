import {
  PLAN,
  PLAN_LABELS,
  getPlanChangeType,
  type SubscriptionPlan,
} from "@blynta/types";
import { FilmIcon, SparklesIcon } from "@/features/dashboard/icons";
import { Layers } from "lucide-react";

// Presentation only. Prices and allocations are supplied by the billing API.
export const PLAN_PRESENTATION = [
  {
    id: PLAN.FREE,
    Icon: FilmIcon,
    description: "Get started with Blynta",
    features: [
      "AI Clips and Studio access",
      "Local timeline editing included",
      "Cloud exports use shared credits",
      "720p and 1080p Studio exports",
    ],
  },
  {
    id: PLAN.PRO,
    Icon: SparklesIcon,
    badge: "Recommended",
    description: "For creators who publish regularly",
    features: [
      "AI Clips and Studio access",
      "Local timeline editing included",
      "Cloud exports use shared credits",
      "Advanced clip prompts and styles",
      "720p and 1080p Studio exports",
    ],
  },
  {
    id: PLAN.BUSINESS,
    Icon: Layers,
    description: "For high-volume creators",
    features: [
      "Everything in Pro",
      "Shared credits for both products",
      "Cloud exports use shared credits",
      "720p and 1080p Studio exports",
    ],
  },
];
export type PlanPresentation = (typeof PLAN_PRESENTATION)[number];
export function planAllowanceText(
  plan: SubscriptionPlan,
  credits?: number,
  feature = false,
) {
  const amount = credits ?? "—";
  return plan === PLAN.FREE
    ? `${amount} one-time credits`
    : `${amount} credits ${feature ? "per" : "/"} month`;
}
export function planActionLabel(
  current: SubscriptionPlan,
  target: SubscriptionPlan,
) {
  const change = getPlanChangeType(current, target);
  return change === "current"
    ? "Current plan"
    : change === "downgrade"
      ? "Downgrade unavailable"
      : `Upgrade to ${PLAN_LABELS[target]}`;
}
