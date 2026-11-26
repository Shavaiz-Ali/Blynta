// TODO: replace placeholders with real Auth types once the auth logic layer is implemented.
// This file is for auth types shared across the feature (forms, session, tokens, etc.).

export type { AuthProvider, SubscriptionPlan as UserPlan } from "@blynta/types";
import type { AuthProvider, SubscriptionPlan as UserPlan } from "@blynta/types";

export type { UserRole } from "@blynta/types";
import type { UserRole } from "@blynta/types";

export type { AuthUser } from "@blynta/types";
import type { AuthUser } from "@blynta/types";

export interface LinkedAccount {
  provider: AuthProvider;
  providerId: string;
  linkedAt?: string;
}

/**
 * Shape returned by GET /users/me (the NestJS backend profile endpoint),
 * unwrapped from the { success, data } envelope.
 */
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  plan: UserPlan;
  creditsBalance: number;
  creditsReserved?: number;
  creditsResetAt: string;
  role: UserRole;
  isWelcomed: boolean;
  referralCode: string;
  linkedAccounts?: LinkedAccount[];
  acceptedTerms?: boolean;
  termsAccepted?: boolean;
  termsAcceptedAt?: string;
  createdAt?: string;
}

export interface AuthSession {
  user: AuthUser | null;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface EmailVerificationRequest {
  code: string;
}
