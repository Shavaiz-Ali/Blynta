/* eslint-disable @typescript-eslint/no-require-imports -- Existing Node component test approach. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const {
  load,
  elements,
  createFixture,
  workspaceMocks,
} = require("./app-shell-harness.cjs");
const root = path.resolve(__dirname, "..");
const { getAppRoute } = load("components/layout/routes.ts");

for (const [route, title] of Object.entries({
  "/dashboard": "Home",
  "/projects": "Projects",
  "/projects/job-1": "Project details",
  "/projects/job-1/clips/clip-1": "Clip details",
  "/captions": "Add Captions",
  "/transcription": "Transcription",
  "/studio": "AI Studio",
  "/studio/clip-1": "AI Studio",
  "/my-clips": "My Clips",
  "/publications": "Publications",
  "/calendar": "Calendar",
  "/social-accounts": "Social Accounts",
  "/profile": "Profile",
  "/billing": "Pricing",
  "/billing/usage": "Credit Usage",
  "/activity": "Activity",
})) {
  test(`${route} inherits one global header and all right controls`, () => {
    const fixture = createFixture();
    fixture.setPath(route);
    const html = renderToStaticMarkup(
      React.createElement(
        fixture.AppShell,
        null,
        React.createElement(fixture.PageContent, null, "Feature content"),
      ),
    );
    assert.equal((html.match(/data-app-header=/g) || []).length, 1);
    assert.equal((html.match(/<header\b/g) || []).length, 1);
    assert.equal((html.match(/<main\b/g) || []).length, 1);
    const header = html.match(/<header\b.*?<\/header>/)?.[0];
    assert.match(header, /aria-label="Blynta home"/);
    if (getAppRoute(route).showHeaderTitle === false)
      assert.doesNotMatch(header, /workspace-header-title/);
    else assert.ok(header.includes(`class="workspace-header-title">${title}<`));
    if (getAppRoute(route).pageHeading) assert.doesNotMatch(header, /<h1\b/);
    else assert.ok(header.includes(`>${title}</h1>`));
    assert.equal(
      (html.match(/aria-label="View credit balance"/g) || []).length,
      1,
    );
    assert.match(header, />50<\/span><span[^>]*>credits<\/span>/);
    assert.match(html, /aria-label="Invite people"/);
    const breadcrumb = getAppRoute(route).breadcrumb;
    if (breadcrumb) {
      const trail = html.match(/<nav aria-label="Breadcrumb".*?<\/nav>/)?.[0];
      assert.ok(trail);
      assert.ok(html.indexOf(trail) > html.indexOf("</header>"));
      assert.equal(
        html.indexOf(trail) > html.indexOf("<main"),
        !getAppRoute(route).workspace,
      );
      assert.ok(trail.includes('href="/dashboard"'));
      for (const { href } of breadcrumb.parents)
        assert.ok(trail.includes(`href="${href}"`));
      assert.ok(trail.includes(breadcrumb.current));
      assert.doesNotMatch(trail, /<ol[^>]*\bflex-col\b/);
      assert.doesNotMatch(trail, />Workspace</);
    } else {
      assert.doesNotMatch(html, /aria-label="Breadcrumb"/);
    }
    assert.match(html, /Notifications/);
    assert.match(html, /Layout Preview/);
    assert.equal(getAppRoute(route).workspace, route === "/studio/clip-1");
  });
}

test("section metadata does not match similarly named paths", () => {
  for (const route of ["/studio-old/clip", "/my-clips-backup", "/billing-old"])
    assert.equal(getAppRoute(route).title, "Blynta");
});

test("shared shell owns collapse and drawer state across route changes", () => {
  const state = [];
  let cursor = 0,
    pathname = "/dashboard",
    profileQueries = 0;
  function Header() {}
  function Sidebar() {}
  function Sheet() {}
  const { AppShell } = load("components/layout/AppShell.tsx", {
    react: {
      ...React,
      useRef: (current) => ({ current }),
      useState(initial) {
        const i = cursor++;
        if (!(i in state)) state[i] = initial;
        return [
          state[i],
          (value) => {
            state[i] = typeof value === "function" ? value(state[i]) : value;
          },
        ];
      },
    },
    "next/navigation": { usePathname: () => pathname },
    "@blynta/auth/client": { logoutProduct() {} },
    "@/features/auth/queries": {
      useCurrentUser: () => {
        profileQueries++;
        return {};
      },
    },
    "@/features/billing/queries": { useCreditBalance: () => ({}) },
    "@blynta/ui": {
      AppSidebar: Sidebar,
      AppButton() {},
      AppCreditsControl() {},
      AppLogoutDialog() {},
    },
    "./AppHeader": { AppHeader: Header },
    "@/components/ui/sheet": { Sheet },
    "@/features/dashboard/components/InviteMembersDialog": {
      InviteMembersDialog() {},
    },
  });
  const render = () => {
    cursor = 0;
    return elements(AppShell({ children: "content" }));
  };
  let tree = render();
  assert.equal(tree.find((el) => el.type === Sidebar).props.collapsed, true);
  tree
    .find((el) => el.props.render?.props["aria-controls"] === "app-sidebar")
    .props.render.props.onClick();
  pathname = "/studio/clip-1";
  tree = render();
  assert.equal(tree.find((el) => el.type === Sidebar).props.collapsed, false);
  tree.find((el) => el.type === Header).props.onMenu();
  tree = render();
  assert.equal(tree.find((el) => el.type === Sheet).props.open, true);
  // The production sidebar's mobile link callback closes the same drawer.
  const content = elements(tree.find((el) => el.type === Sheet)).find(
    (el) => el.props.onNavigate,
  );
  assert.ok(content);
  content.props.onNavigate();
  tree = render();
  assert.equal(tree.find((el) => el.type === Sheet).props.open, false);
  assert.equal(profileQueries, 4); // One observer per shell render, shared with both sidebars.
});

test("notifications still open through the existing controlled component", () => {
  let open = false;
  const { NotificationBell } = load(
    "features/notifications/components/NotificationBell.tsx",
    {
      react: {
        ...React,
        useState: () => [
          open,
          (value) => {
            open = value;
          },
        ],
      },
      "@blynta/ui": { AppNotificationControl() {} },
      "../queries": { useUnreadCountQuery: () => ({ data: { count: 7 } }) },
      "./NotificationDropdown": { NotificationDropdown() {} },
    },
  );
  let tree = NotificationBell({});
  assert.equal(tree.props.unreadCount, 7);
  tree.props.onOpenChange(true);
  tree = NotificationBell({});
  assert.equal(tree.props.open, true);
  tree.props.children.props.onClose();
  assert.equal(NotificationBell({}).props.open, false);
});

test("Studio places history in the project menu, media with editing tools and changes in the Edits tab", () => {
  const fixture = workspaceMocks();
  const state = [];
  let cursor = 0;
  function Library() {}
  function Preview() {}
  const { StudioWorkspace } = load("features/ai-editor/StudioWorkspace.tsx", {
    ...fixture.mocks,
    react: {
      ...React,
      useEffect() {},
      useRef: (value) => ({ current: value }),
      useState(initial) {
        const i = cursor++;
        if (!(i in state)) state[i] = initial;
        return [
          state[i],
          (value) => {
            state[i] = typeof value === "function" ? value(state[i]) : value;
          },
        ];
      },
    },
    "./StudioToolDialog": { StudioToolDialog: Library },
    "./StudioPreviewPanel": { StudioPreviewPanel: Preview },
    "./StudioConversation": { StudioConversation() {} },
    "./StudioPromptComposer": { StudioPromptComposer() {} },
  });
  const render = () => {
    cursor = 0;
    return elements(StudioWorkspace(fixture));
  };
  let tree = render();
  assert.equal(tree[0].props.workspace, true);
  const titleRow = tree.find((el) => el.props["aria-label"] === "Clip tools");
  const preview = tree.find((el) => el.type === Preview);
  const toolbar = preview.props.toolbar;
  const byText = (surface, label) =>
    elements(surface).find(
      (el) =>
        React.Children.toArray(el.props.children).some(
          (child) => typeof child === "string" && child.trim() === label,
        ) && el.props.onClick,
    );
  assert.ok(byText(titleRow, "Export"));
  byText(titleRow, "History").props.onClick();
  tree = render();
  assert.equal(tree.find((el) => el.type === Library).props.open, true);
  assert.equal(tree.find((el) => el.type === Library).props.tab, "history");
  const timeline = tree.find((el) => el.props.renderTools);
  timeline.props.renderTools(null, null).props.onMedia();
  tree = render();
  assert.equal(tree.find((el) => el.type === Library).props.tab, "media");
  tree
    .find((el) => el.props.value === "assistant" && el.props.onValueChange)
    .props.onValueChange("edits");
  assert.ok(
    render().some((el) => el.props.value === "edits" && el.props.onValueChange),
  );
  assert.equal(preview.props.mode, "original");
  toolbar.props.onValueChange("preview");
  assert.equal(
    render().find((el) => el.type === Preview).props.mode,
    "preview",
  );
});

test("profile keeps the shared account menu and existing destinations", () => {
  const { UserDropdown } = load(
    "features/dashboard/components/UserDropdown.tsx",
    {
      "@blynta/ui": { AppAccountMenu() {} },
      "@blynta/auth/client": { logoutProduct() {} },
    },
  );
  const onInvite = () => {};
  const tree = UserDropdown({ profile: { name: "Account" }, onInvite });
  assert.deepEqual(
    tree.props.links.flatMap((link) =>
      link.render ? [link.render.props.href] : [],
    ),
    ["/profile", "/activity", "/billing"],
  );
  assert.equal(
    tree.props.links.find((link) => link.label === "Invite members").onClick,
    onInvite,
  );
  assert.equal(typeof tree.props.onSignOut, "function");
});

test("the header retains session identity before the profile query resolves", () => {
  const fixture = createFixture();
  const { AppHeaderRight } = load("components/layout/AppHeaderRight.tsx", {
    "@blynta/auth/react": {
      useSession: () => ({ data: { user: { name: "Session User" } } }),
    },
    "@blynta/auth/client": { logoutProduct() {} },
    "next-themes": { useTheme: () => ({ theme: "dark", setTheme() {} }) },
    "@/features/notifications/components/NotificationBell": {
      NotificationBell: () =>
        React.createElement("button", null, "Notifications"),
    },
  });
  const html = renderToStaticMarkup(
    React.createElement(AppHeaderRight, { onInvite() {} }),
  );
  assert.match(html, /Notifications/);
  assert.match(html, /Session User/);
  assert.ok(fixture.AppShell);
});

test("only authenticated route layout mounts the shell; providers stay above it", () => {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  assert.match(
    read("app/(main)/layout.tsx"),
    /<AppShell>\{children\}<\/AppShell>/,
  );
  for (const file of [
    "app/layout.tsx",
    "app/(auth)/layout.tsx",
    "app/share/[token]/page.tsx",
    "app/auth/callback/route.ts",
  ])
    assert.doesNotMatch(read(file), /AppShell|AppProductHeader/);
  assert.match(read("app/layout.tsx"), /<Providers>\{children\}<\/Providers>/);
  function audit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) audit(file);
      else if (file.endsWith(".tsx"))
        assert.doesNotMatch(
          fs.readFileSync(file, "utf8"),
          /DashboardLayout|DashboardHeaderRight|<AppProductHeader|<AppSidebar\b/,
        );
    }
  }
  audit(path.join(root, "features"));
});

test("mobile Studio sizes the Assistant to the visual viewport independently of editor scrolling", () => {
  const fixture = workspaceMocks(),
    effects = [];
  const previousWindow = global.window;
  const viewport = new EventTarget();
  viewport.height = 900;
  viewport.offsetTop = 0;
  const browser = new EventTarget();
  browser.visualViewport = viewport;
  global.window = browser;
  try {
    const { StudioWorkspace } = load("features/ai-editor/StudioWorkspace.tsx", {
      ...fixture.mocks,
      react: {
        ...React,
        useEffect: (fn) => effects.push(fn),
        useRef: (value) => ({ current: value }),
        useState: (value) => [value, () => {}],
      },
    });
    const workspace = elements(StudioWorkspace(fixture)).find(
      (el) => "data-studio-workspace" in el.props,
    );
    const properties = new Map();
    const surface = {
      style: { setProperty: (name, value) => properties.set(name, value) },
      closest: () => ({ getBoundingClientRect: () => ({ top: 56 }) }),
      getBoundingClientRect: () => ({ top: -250 }),
    };
    workspace.props.ref.current = surface;
    const cleanup = effects
      .map((effect) => effect())
      .filter((fn) => typeof fn === "function");
    const visibleHeight = () => properties.get("--studio-visible-height");
    assert.equal(visibleHeight(), "844px");
    viewport.height = 480;
    viewport.dispatchEvent(new Event("resize"));
    assert.equal(visibleHeight(), "424px");
    viewport.height = 900;
    viewport.dispatchEvent(new Event("resize"));
    assert.equal(visibleHeight(), "844px");
    viewport.height = 1000;
    browser.dispatchEvent(new Event("resize"));
    assert.equal(visibleHeight(), "944px");
    cleanup.forEach((fn) => fn());
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});
