type AppRoute = {
  title: string;
  workspace?: boolean;
  pageHeading?: boolean;
  showHeaderTitle?: boolean;
  projectDetails?: boolean;
  clipDetails?: boolean;
  breadcrumb?: {
    parents: { title: string; href: string }[];
    current: string;
    alignToContent?: boolean;
  };
};

export const newProjectHref = "/short-clips";
export const creationInputId = "create-clips";
export const homeCreationHref = `/dashboard#${creationInputId}`;

export function focusCreation() {
  document.getElementById(creationInputId)?.focus();
}

const jobsParent = { title: "Jobs", href: "/job-history" };
const clipsParent = { title: "My Clips", href: "/my-clips" };

/** Match URL segments, including dynamic descendants, without substring matches. */
const sections = {
  dashboard: { title: "Home" },
  "short-clips": { title: "Short Clips", pageHeading: true },
  "long-clips": { title: "Long Clips", pageHeading: true },
  captions: { title: "Add Captions", pageHeading: true },
  transcription: { title: "Transcription", pageHeading: true },
  "job-history": { title: "Jobs", pageHeading: true },
  "my-clips": { title: "My Clips", pageHeading: true, showHeaderTitle: false },
  jobs: { title: "My Clips" },
  studio: { title: "AI Studio", pageHeading: true },
  publications: { title: "Publications", pageHeading: true },
  calendar: { title: "Calendar", pageHeading: true },
  "social-accounts": { title: "Social Accounts", pageHeading: true },
  billing: { title: "Pricing", pageHeading: true, showHeaderTitle: false },
  profile: { title: "Profile", pageHeading: true },
  activity: { title: "Activity" },
  notifications: { title: "Notifications", pageHeading: true },
  settings: { title: "Settings" },
} satisfies Record<string, AppRoute>;

export function getAppRoute(pathname: string): AppRoute {
  const [section, resource, page, clip] = pathname.split("/").filter(Boolean);
  const route: AppRoute = Object.hasOwn(sections, section)
    ? sections[section as keyof typeof sections]
    : { title: "Blynta" };
  if (!resource) return { ...route, workspace: false };

  switch (section) {
    case "billing":
      return resource === "usage"
        ? {
            ...route,
            title: "Credit Usage",
            workspace: false,
            breadcrumb: {
              parents: [{ title: "Pricing", href: "/billing?tab=plans" }],
              current: "Credit Usage",
              alignToContent: true,
            },
          }
        : { ...route, workspace: false };
    case "short-clips":
      return {
        title: "Short clip job",
        pageHeading: true,
        workspace: false,
        breadcrumb: { parents: [jobsParent], current: "Job details" },
      };
    case "long-clips":
      return {
        title: "Long clip analysis",
        pageHeading: true,
        workspace: false,
        breadcrumb: {
          parents: [{ ...jobsParent, href: "/job-history?tool=long" }],
          current: "Analysis details",
        },
      };
    case "jobs":
    case "my-clips": {
      const generatedClip = page === "clips" && Boolean(clip);
      if (section === "my-clips" && !page) {
        return {
          title: "Project Details",
          projectDetails: true,
          workspace: false,
          breadcrumb: { parents: [clipsParent], current: "Project Details" },
        };
      }
      return {
        title: generatedClip ? "Clip details" : "Source video",
        clipDetails: generatedClip,
        pageHeading: !generatedClip,
        workspace: false,
        breadcrumb: {
          parents: generatedClip
            ? [
                clipsParent,
                { title: "Source video", href: `/my-clips/${resource}` },
              ]
            : [clipsParent],
          current: generatedClip ? "Clip details" : "Video details",
        },
      };
    }
    case "studio":
      return {
        ...route,
        title: "Clip editor",
        workspace: true,
        breadcrumb: {
          parents: [{ title: "AI Studio", href: "/studio" }],
          current: "Editing workspace",
        },
      };
    default:
      return { ...route, workspace: false };
  }
}
