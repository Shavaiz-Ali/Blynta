type AppRoute = {
  title: string;
  workspace?: boolean;
  pageHeading?: boolean;
};

export const newProjectHref = "/short-clips";

/** Match URL segments, including dynamic descendants, without substring matches. */
const sections = {
  dashboard: { title: "Home", pageHeading: true },
  "short-clips": { title: "Short Clips", pageHeading: true },
  "long-clips": { title: "Long Clips", pageHeading: true },
  captions: { title: "Add Captions", pageHeading: true },
  transcription: { title: "Transcription", pageHeading: true },
  "job-history": { title: "Jobs", pageHeading: true },
  "my-clips": { title: "My Clips", pageHeading: true },
  jobs: { title: "My Clips" },
  studio: { title: "AI Studio", pageHeading: true },
  publications: { title: "Publications", pageHeading: true },
  calendar: { title: "Calendar", pageHeading: true },
  "social-accounts": { title: "Social Accounts", pageHeading: true },
  billing: { title: "Billing", pageHeading: true },
  profile: { title: "Profile", pageHeading: true },
  activity: { title: "Activity" },
  notifications: { title: "Notifications", pageHeading: true },
  settings: { title: "Settings" },
} satisfies Record<string, AppRoute>;

export function getAppRoute(pathname: string): AppRoute {
  const [section, resource] = pathname.split("/").filter(Boolean);
  const route: AppRoute = Object.hasOwn(sections, section)
    ? sections[section as keyof typeof sections]
    : { title: "Blynta" };
  return { ...route, workspace: section === "studio" && !!resource };
}
