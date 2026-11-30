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

export const creationInputId = "create-clips";
export const homeCreationHref = `/dashboard#${creationInputId}`;
export const newProjectHref = homeCreationHref;

export function focusCreation() {
  document.getElementById(creationInputId)?.focus();
}

const projectsParent = { title: "Projects", href: "/projects" };
const clipsParent = { title: "My Clips", href: "/my-clips" };

/** Match URL segments, including dynamic descendants, without substring matches. */
const sections = {
  dashboard: { title: "Home" },
  captions: { title: "Add Captions", pageHeading: true },
  transcription: { title: "Transcription", pageHeading: true },
  projects: { title: "Projects", pageHeading: true },
  "my-clips": { title: "My Clips", pageHeading: true, showHeaderTitle: false },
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
    case "projects":
    case "my-clips": {
      const generatedClip = page === "clips" && Boolean(clip);
      const parent = section === "projects" ? projectsParent : clipsParent;
      const title = generatedClip ? "Clip details" : "Project details";
      return {
        title,
        projectDetails: !generatedClip,
        clipDetails: generatedClip,
        pageHeading: true,
        workspace: false,
        breadcrumb: {
          parents: generatedClip
            ? [
                parent,
                { title: "Project details", href: `/projects/${resource}` },
              ]
            : [parent],
          current: title,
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
