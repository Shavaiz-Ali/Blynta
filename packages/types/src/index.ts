/** Stable contracts shared by the frontends; product-specific profile fields stay in their app. */
export type {
  CreditBalance,
  CreditEstimate,
  CreditTransaction,
  CreditHistoryPage,
  CreditHistoryFilters,
  BillingPlan,
  CreditProduct,
  CreditTransactionType,
} from "./billing";
export { CREDIT_PRODUCT, CREDIT_TRANSACTION_TYPE } from "./billing";
export * from "./plans";
export * from "./identity";
export * from "./long-clips";
export type ProductId = "blynta-main" | "blynta-studio" | "blynta-admin";
export interface AuthUser {
  id: string;
  email: string;
  role: string;
  name?: string | null;
  avatarUrl?: string | null;
  emailVerified?: boolean;
  acceptedTerms?: boolean;
  termsAccepted?: boolean;
  termsAcceptedAt?: Date | string;
}
export type ApiEnvelope<T> =
  | { success: true; data: T }
  | { success: false; error: { message: string; code: string } };
