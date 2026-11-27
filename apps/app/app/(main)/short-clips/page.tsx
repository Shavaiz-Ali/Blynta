import { Captions, RectangleVertical, ScanLine } from "lucide-react";
import { HeroInput } from "@/features/dashboard/components/HeroInput";
import { ToolPage, ToolPanel } from "@/features/production/ToolPage";

export default function ShortClipsPage() {
  return (
    <ToolPage tool="short">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <HeroInput />
        <ToolPanel title="Clip output">
          <ul className="divide-y text-sm">
            {[
              { icon: RectangleVertical, title: "Vertical video", description: "9:16 MP4 clips for Shorts and other vertical feeds." },
              { icon: ScanLine, title: "Selected highlights", description: "Blynta picks moments based on your style and focus instructions." },
              { icon: Captions, title: "Burned-in captions", description: "The highlight style also sets the caption style." },
            ].map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-0.5 leading-6 text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </ToolPanel>
      </div>
    </ToolPage>
  );
}
