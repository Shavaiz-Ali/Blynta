import { PageContent } from "@/components/layout/PageContent";
import { HeroInput } from "@/features/dashboard/components/HeroInput";

export function ClipCreationPage({ mode }: { mode: "short" | "long" }) {
  return (
    <PageContent>
      <div className="mx-auto w-full max-w-[55rem] py-3 sm:py-6">
        <HeroInput initialMode={mode} workspace />
      </div>
    </PageContent>
  );
}
