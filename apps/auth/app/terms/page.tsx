import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms and Conditions | Blynta",
  description: "Read Blynta's Terms and Conditions and platform usage policies.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to sign in</span>
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Terms and Conditions
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Last updated: November 2026
          </p>
        </div>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-sm text-muted-foreground leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing, creating an account, or using the Blynta platform
              (&quot;Service&quot;), you acknowledge and agree to comply with and be bound
              by these Terms and Conditions (&quot;Terms&quot;). If you do not agree with
              any part of these Terms, you may not access or use the Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              2. Description of the Service
            </h2>
            <p>
              Blynta provides an automated AI-driven media processing platform that
              enables creators and teams to generate vertical highlights, subtitles,
              video reframing, and visual assets from user-provided video content.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              3. User Accounts and Security
            </h2>
            <p>
              When registering for an account, you agree to provide true, accurate,
              and complete information. You are solely responsible for maintaining
              the security of your account credentials and for all activities that
              occur under your account.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              4. Content Ownership & License
            </h2>
            <p>
              You retain full ownership of all source videos and content you upload
              to Blynta. By submitting content, you grant Blynta a worldwide,
              non-exclusive, royalty-free license solely for the purpose of
              processing, analyzing, and delivering your requested media assets.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              5. Acceptable Use Policy
            </h2>
            <p>
              You agree not to use Blynta to process, distribute, or facilitate
              unlawful, defamatory, abusive, or infringing content. You represent
              that you possess all necessary rights and clearances for any media you
              submit to the platform.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              6. Billing, Credits & Subscriptions
            </h2>
            <p>
              Credit allocations, billing cycles, and subscription fees are
              governed by your active plan terms. Credits consumed during media
              processing are non-refundable once rendering has commenced, subject to
              applicable consumer laws.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              7. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted by applicable law, Blynta shall not be
              liable for any indirect, incidental, special, consequential, or punitive
              damages resulting from your use of or inability to use the Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              8. Contact
            </h2>
            <p>
              If you have any questions regarding these Terms and Conditions, please
              contact us at{" "}
              <a
                href="mailto:support@blynta.com"
                className="text-primary hover:underline"
              >
                support@blynta.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
