import { signOut } from "@/auth";
import { AppButton } from "@blynta/ui";
import { AuthExperience } from "@/features/auth/components/AuthExperience";
import { AuthCard } from "@/features/auth/components/AuthCard";

export default function LogoutPage() {
  return (
    <AuthExperience>
      <AuthCard
        backToSignIn
        header={
          <>
            <h1>Sign out of Blynta?</h1>
            <p className="text-sm text-muted-foreground">
              This signs you out of your Blynta account, App, and Studio.
            </p>
          </>
        }
      >
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <AppButton type="submit" className="w-full">
            Sign out of all consumer apps
          </AppButton>
        </form>
      </AuthCard>
    </AuthExperience>
  );
}
