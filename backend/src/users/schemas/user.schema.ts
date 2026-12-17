import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { DEFAULT_PLAN_CREDITS } from '../../billing/credit-config';

export type UserDocument = User & Document;

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

import { UserPlan } from '@blynta/types/contracts';
export { UserPlan };

// Add new providers here ONLY — no other schema changes needed to support a new one
export enum AuthProvider {
  LOCAL = 'local',
  GOOGLE = 'google',
  FACEBOOK = 'facebook',
  APPLE = 'apple',
  GITHUB = 'github',
}

export const PLAN_CREDITS: Record<UserPlan, number> = {
  ...DEFAULT_PLAN_CREDITS,
};

// One linked external account — a user can have many of these, one per provider
@Schema({ _id: false })
export class LinkedAccount {
  @Prop({ required: true, enum: AuthProvider })
  provider: AuthProvider;

  @Prop({ required: true })
  providerId: string; // the stable ID that provider gives us (Google's "sub", Facebook's "id", etc.)

  @Prop({ default: () => new Date() })
  linkedAt: Date;
}
export const LinkedAccountSchema = SchemaFactory.createForClass(LinkedAccount);

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ select: false })
  password?: string; // absent entirely for social-only accounts

  @Prop({ trim: true })
  name: string;

  @Prop()
  avatarUrl: string;

  @Prop({ default: false })
  emailVerified: boolean;

  @Prop({ enum: UserRole, default: UserRole.USER })
  role: UserRole;

  // --- Auth: generic, extensible ---
  @Prop({ type: [LinkedAccountSchema], default: [] })
  linkedAccounts: LinkedAccount[];

  // --- Plan (fast path for feature gating — no join needed) ---
  @Prop({ type: String, enum: UserPlan, default: UserPlan.FREE })
  plan: UserPlan;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: false })
  isWelcomed: boolean;

  @Prop({ default: false })
  acceptedTerms: boolean;

  @Prop({ default: false })
  termsAccepted: boolean;

  @Prop()
  acceptedTermsAt?: Date;

  @Prop()
  termsAcceptedAt?: Date;

  @Prop({ default: 'v1' })
  termsVersion?: string;

  // --- Credits system ---
  @Prop({
    default: PLAN_CREDITS[UserPlan.FREE],
    min: 0,
    validate: Number.isSafeInteger,
  })
  creditsBalance: number;

  @Prop({ default: 0, min: 0, validate: Number.isSafeInteger })
  creditsReserved: number;

  @Prop({ default: false })
  creditLedgerInitialized: boolean;

  // Only new accounts carry this marker. Legacy balances are preserved as opening entries.
  @Prop()
  freeCreditPolicy?: string;

  // Refunded credits already spent/held are recovered from future available credits.
  @Prop({ default: 0, min: 0, validate: Number.isSafeInteger })
  creditDebt: number;

  @Prop()
  freeCreditGrantAt?: Date;

  @Prop({ default: 0, min: 0, validate: Number.isSafeInteger })
  totalCreditsUsed: number;

  @Prop({ default: () => new Date() })
  creditsResetAt: Date;

  // --- Security/auditing ---
  @Prop()
  lastLoginAt: Date;

  @Prop({ select: false })
  refreshTokenHash: string;
  @Prop()
  otpCode: string; // hashed, never plain

  @Prop()
  otpExpiresAt: Date;

  @Prop()
  passwordResetToken: string; // hashed

  @Prop()
  passwordResetExpiresAt: Date;

  @Prop({ required: true, unique: true, index: true })
  referralCode: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  referredBy: Types.ObjectId;

  @Prop({ default: false })
  referralRewardGranted: boolean;

  @Prop({ default: 0 })
  successfulReferralCount: number;

  @Prop({ default: false })
  hasLoggedInOnce: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ passwordResetToken: 1 }, { sparse: true });

// Ensures the same provider+providerId pair can't be linked to two different users,
// while still allowing many different providers per user.
UserSchema.index(
  { 'linkedAccounts.provider': 1, 'linkedAccounts.providerId': 1 },
  { unique: true, sparse: true },
);
