import { redirect } from "next/navigation";

export default function LegacyPage() {
  redirect("/dashboard?duration=5-10#create-clips");
}
