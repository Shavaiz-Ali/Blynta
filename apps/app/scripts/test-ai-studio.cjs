/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness uses CommonJS and a TypeScript loader. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { test } = require("node:test");
const root = path.resolve(__dirname, "..");
test("query cache is isolated when the authenticated account changes", () => {
  const {
    QueryClient,
    defaultShouldDehydrateQuery,
  } = require("@tanstack/react-query");
  let owner = "account-one",
    captured;
  const { QueryProvider } = load("providers/QueryProvider.tsx", {
    "@blynta/auth/react": {
      useSession: () => ({
        status: "authenticated",
        data: { user: { id: owner } },
      }),
    },
    "@tanstack/react-query": {
      QueryClient,
      defaultShouldDehydrateQuery,
      isServer: false,
      QueryClientProvider: ({ client, children }) => {
        captured = client;
        return children;
      },
    },
    "@tanstack/react-query-devtools": { ReactQueryDevtools: () => null },
  });
  renderToStaticMarkup(React.createElement(QueryProvider, {}, "Workspace"));
  const previous = captured;
  previous.setQueryData(["ai-editor", "session"], "private conversation");
  owner = "account-two";
  renderToStaticMarkup(React.createElement(QueryProvider, {}, "Workspace"));
  assert.notEqual(captured, previous);
  assert.equal(captured.getQueryData(["ai-editor", "session"]), undefined);
  previous.clear();
  captured.clear();
});
function load(relative, mocks = {}) {
  const filename = path.join(root, relative),
    mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = (id) => {
    if (id in mocks) return mocks[id];
    if (id.endsWith(".module.css"))
      return { default: new Proxy({}, { get: (_, key) => String(key) }) };
    if (id.startsWith("@/")) {
      const adminRoot = path.resolve(root, "../admin");
      const appRoot = filename.startsWith(adminRoot + path.sep)
        ? adminRoot
        : root;
      const target = path.join(appRoot, id.slice(2));
      for (const ext of [".ts", ".tsx"])
        if (fs.existsSync(target + ext))
          return load(path.relative(root, target + ext), mocks);
    }
    if (id === "@blynta/ui")
      return load("../../packages/ui/src/index.ts", mocks);
    if (id.startsWith("@blynta/ui/"))
      return load(
        "../../packages/ui/src/" + id.slice("@blynta/ui/".length) + ".tsx",
        mocks,
      );
    if (id.startsWith(".")) {
      const target = path.resolve(path.dirname(filename), id);
      for (const ext of [".ts", ".tsx"])
        if (fs.existsSync(target + ext))
          return load(path.relative(root, target + ext), mocks);
    }
    return original(id);
  };
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    filename,
  );
  return mod.exports;
}
const ui = {
  Skeleton: () => React.createElement("div", { "data-loading": true }),
};
test("project states use only previews matching the authoritative saved revision", () => {
  const { projectStatus } = load("features/ai-editor/StudioClipCard.tsx", {
    "@/features/dashboard/utils": { platformIcon: () => null },
    "@/features/jobs/components/ProjectGeneratedClips": {
      ClipFrame: () => null,
    },
    "@/features/projects/presentation": { clipHref: () => "" },
  });
  const project = { revision: 3 };
  assert.equal(
    projectStatus({
      ...project,
      latestPreview: { revision: 2, status: "completed" },
    }),
    "Changes pending",
  );
  assert.equal(
    projectStatus({
      ...project,
      latestPreview: { revision: 2, status: "processing" },
    }),
    "Changes pending",
  );
  assert.equal(
    projectStatus({
      ...project,
      latestPreview: { revision: 3, status: "completed" },
    }),
    "Preview ready",
  );
  assert.equal(
    projectStatus({
      ...project,
      latestPreview: { revision: 3, status: "processing" },
    }),
    "Rendering",
  );
  assert.equal(
    projectStatus({
      ...project,
      latestPreview: { revision: 3, status: "failed" },
    }),
    "Render failed",
  );
});
const selector = load("features/ai-editor/ModelSelector.tsx", {
  "@/components/ui/skeleton": ui,
});
const availability = {
  plan: "pro",
  selectionAllowed: true,
  defaultModelId: "registered-1",
  models: [
    {
      id: "registered-1",
      displayName: "Registered model",
      provider: "google",
      description: "Tested model",
      selectable: true,
    },
    {
      id: "default-only",
      displayName: "Auto only",
      provider: "google",
      selectable: false,
    },
  ],
};
test("premium selector renders only registered selectable choices and Auto", () => {
  const html = renderToStaticMarkup(
    React.createElement(selector.ModelSelector, {
      data: availability,
      loading: false,
      selected: "auto",
      onChange: () => {},
    }),
  );
  assert.match(html, /Auto \(Recommended\)/);
  const chosen = renderToStaticMarkup(
    React.createElement(selector.ModelSelector, {
      data: availability,
      loading: false,
      selected: "registered-1",
      onChange: () => {},
    }),
  );
  assert.match(chosen, /Registered model/);
  assert.match(html, /role="combobox"/);
  assert.doesNotMatch(html, /Auto only/);
  assert.doesNotMatch(html, /gpt-4o|claude|credential/);
});
test("free selector cannot override Auto and rejects forged explicit selections", () => {
  const data = { ...availability, plan: "free", selectionAllowed: false };
  const html = renderToStaticMarkup(
    React.createElement(selector.ModelSelector, {
      data,
      loading: false,
      selected: "auto",
      onChange: () => {},
    }),
  );
  assert.doesNotMatch(html, /role="combobox"/);
  const downgraded = renderToStaticMarkup(
    React.createElement(selector.ModelSelector, {
      data,
      loading: false,
      selected: "registered-1",
      onChange: () => {},
    }),
  );
  assert.doesNotMatch(downgraded, /role="combobox"/);
  assert.match(downgraded, /Use Auto for your current plan/);
  assert.match(
    selector.modelSelectionError(data, "registered-1"),
    /current plan uses Auto/,
  );
});
test("stale selections remain visible and fail instead of switching models", () => {
  assert.match(
    selector.modelSelectionError(availability, "disabled-model"),
    /unavailable/,
  );
  assert.match(
    selector.modelSelectionError(
      { ...availability, defaultModelId: null },
      "auto",
    ),
    /No default/,
  );
  assert.equal(
    selector.modelSelectionError(
      { ...availability, defaultModelId: null, compatibilityMode: true },
      "auto",
    ),
    undefined,
  );
});
const presentation = load("features/ai-editor/presentation.ts");
test("render and proposal polling stops on terminal statuses", () => {
  for (const state of ["queued", "processing"])
    assert.equal(presentation.renderPollInterval(state), 2500);
  for (const state of ["completed", "failed", "cancelled", undefined])
    assert.equal(presentation.renderPollInterval(state), false);
  for (const state of ["generating", "applying"])
    assert.equal(presentation.proposalPollInterval(state), 2500);
  for (const state of [
    "pending",
    "clarification",
    "unsupported",
    "failed",
    "applied",
    "rejected",
  ])
    assert.equal(presentation.proposalPollInterval(state), false);
});
const change = {
  action: "add",
  operation: {
    id: "zoom",
    type: "zoom",
    start: 12.4,
    end: 14.4,
    params: { fromScale: 1, toScale: 1.3, easing: "easeInOut" },
  },
};
test("proposal descriptions derive timing and parameters from validated patch data", () => {
  assert.deepEqual(presentation.describeChange(change), {
    title: "Add Zoom",
    detail: "00:12.4 – 00:14.4 · 1× → 1.3× · Smooth",
  });
  assert.match(
    presentation.describeChange({
      action: "update_original_audio",
      controls: {
        gain: 0.7,
        enabled: true,
        fadeIn: 1,
        fadeOut: 2,
        mutes: [],
        automation: [],
      },
    }).detail,
    /Volume 70%/,
  );
});

test("timeline uses output time for audio and maps a trimmed source to the playhead", () => {
  const { timelineItems, sourceTime, outputTime, splitPoint } = load(
    "features/ai-editor/studio-timeline.ts",
  );
  const plan = {
    operations: [],
    video: {
      fps: 30,
      segments: [
        {
          id: "segment",
          type: "video",
          sourceStart: 12,
          sourceEnd: 32,
          crossfade: 0,
        },
      ],
    },
    audio: {
      tracks: [
        {
          id: "music",
          role: "music_track",
          start: 3,
          sourceStart: 5,
          sourceEnd: 19,
          enabled: true,
        },
      ],
    },
  };
  const items = timelineItems(plan, 20);
  const music = items.find((item) => item.id === "music");
  assert.deepEqual([music.start, music.end], [3, 17]);
  assert.equal(sourceTime(plan, 3), 15);
  assert.equal(outputTime(plan, 15, 0), 3);
  assert.equal(
    splitPoint(
      plan,
      items.find((item) => item.track === "video"),
      4,
    ).point,
    16,
  );
});
function transportHarness() {
  const calls = [],
    invalidations = [];
  let mutation;
  const axiosClient = {
    post: async (...args) => {
      calls.push(args);
      return {
        data: { _id: "proposal-1", sessionId: "session-1", status: "pending" },
      };
    },
    get: async (...args) => {
      calls.push(args);
      return { data: availability };
    },
  };
  const client = {
    setQueryData: () => {},
    invalidateQueries: (arg) => {
      invalidations.push(arg.queryKey);
      return Promise.resolve();
    },
  };
  const mocks = {
    "@tanstack/react-query": {
      useQuery: (o) => o,
      useMutation: (o) => (mutation = o),
      useQueryClient: () => client,
      useIsMutating: () => 0,
    },
    "@/config/axiosClient": { axiosClient, ApiError: class extends Error {} },
  };
  return { calls, invalidations, mocks, getMutation: () => mutation };
}
test("task-specific availability query uses the existing API and cancellation signal", async () => {
  const h = transportHarness();
  const hook = load(
    "features/ai-editor/models.ts",
    h.mocks,
  ).useAvailableEditingModels;
  const options = hook("highlight_detection");
  const signal = new AbortController().signal;
  await options.queryFn({ signal });
  assert.deepEqual(options.queryKey, [
    "ai-editor",
    "available-models",
    "highlight_detection",
  ]);
  assert.equal(h.calls[0][1].params.task, "highlight_detection");
  assert.equal(h.calls[0][1].signal, signal);
});
test("retry executes the same proposal body and UUID with no automatic expensive retries", async () => {
  const h = transportHarness(),
    hooks = load("features/ai-editor/queries.ts", h.mocks);
  const options = hooks.useProposeEdit("clip", "plan");
  const body = {
    planId: "plan",
    prompt: "Add a zoom",
    requestId: "fixed-request-id",
    sessionId: "session",
    modelId: "registered-id",
  };
  await options.mutationFn(body);
  await options.mutationFn(body);
  assert.equal(options.retry, false);
  assert.equal(h.calls[0][1], body);
  assert.equal(h.calls[1][1], body);
  assert.equal(h.calls[0][2].timeout, 100000);
});
test("approval invalidates plan, history and proposals without triggering render", async () => {
  const h = transportHarness(),
    hooks = load("features/ai-editor/queries.ts", h.mocks);
  const options = hooks.useProposalAction("clip", "plan", "apply");
  await options.mutationFn("proposal");
  options.onSettled();
  assert.equal(h.calls[0][0], "/clips/clip/ai-edit/proposals/proposal/apply");
  assert.equal(h.calls.length, 1);
  assert.ok(h.invalidations.some((k) => k.join("/") === "ai-editor/plan/plan"));
  assert.ok(h.invalidations.some((k) => k.includes("session")));
});
test("explicit rendering, cancellation and retry invoke the existing version API", async () => {
  const h = transportHarness(),
    hooks = load("features/ai-editor/queries.ts", h.mocks);
  await hooks.useRenderAction("plan", "preview").mutationFn("plan");
  await hooks.useRenderAction("plan", "cancel").mutationFn("version");
  await hooks.useRenderAction("plan", "retry").mutationFn("version");
  assert.deepEqual(
    h.calls.map((c) => c[0]),
    [
      "/ai-editor/plans/plan/preview",
      "/ai-editor/versions/version/cancel",
      "/ai-editor/versions/version/retry",
    ],
  );
});
test("hero job payload forwards registered ID with credit authorization unchanged", async () => {
  const h = transportHarness(),
    hooks = load("features/jobs/queries.ts", {
      ...h.mocks,
      "@/features/billing/queries": { invalidateCurrentUser: () => {} },
    });
  const input = {
    sourceUrl: "https://youtube.com/watch?v=source",
    sourcePlatform: "youtube",
    modelId: "registered-id",
    operationId: "same-credit-operation",
    sourceSeconds: 60,
    maxOutputSeconds: 30,
    authorizedCredits: 10,
    pricingVersion: "current",
  };
  const options = hooks.useCreateJob();
  await options.mutationFn(input);
  assert.equal(h.calls[0][1].modelId, "registered-id");
  assert.equal(h.calls[0][1].authorizedCredits, 10);
  assert.equal(h.calls[0][1].operationId, input.operationId);
  assert.equal(h.calls[0][1].aiModel, undefined);
});
test("proposal card escapes untrusted summaries and disables stale approval", () => {
  const Button = ({ children, ...props }) =>
    React.createElement("button", props, children);
  const { ProposalCard } = load("features/ai-editor/ProposalCard.tsx", {
    "@/components/ui/button": { Button },
  });
  const html = renderToStaticMarkup(
    React.createElement(ProposalCard, {
      proposal: {
        status: "pending",
        baseRevision: 1,
        summary: "<script>unsafe</script>",
        patch: { changes: [change] },
      },
      plan: { revision: 2 },
      busy: false,
      onApply: () => {},
      onReject: () => {},
    }),
  );
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /older revision/);
  assert.match(html, /<button\b[^>]*disabled=""/);
  assert.match(html, /1.3×/);
});
test("actual admin provider page renders safe metadata through its existing query boundary", () => {
  const wrapper = ({ children }) => React.createElement("div", {}, children);
  const mocks = {
    "@tanstack/react-query": {
      useQuery: ({ queryKey }) => ({
        data: {
          items:
            queryKey.includes("providers") ||
            queryKey.includes("provider-catalog")
              ? [
                  {
                    _id: "provider-id",
                    name: "Configured provider",
                    code: "google",
                    adapter: "google",
                    enabled: true,
                    configured: true,
                    modelCount: 2,
                  },
                ]
              : [],
          page: 1,
          pageSize: 25,
          summary: [],
        },
        isPending: false,
        error: null,
      }),
      useQueryClient: () => ({ invalidateQueries: async () => {} }),
    },
    "@/config/axiosClient": { axiosClient: {} },
    "@/components/ui/button": {
      Button: ({ children }) => React.createElement("button", {}, children),
    },
    "@/components/ui/input": { Input: () => React.createElement("input") },
    "@/components/ui/label": { Label: wrapper },
    "@/components/ui/badge": { Badge: wrapper },
    "@/components/ui/skeleton": { Skeleton: wrapper },
    "@/components/ui/card": Object.fromEntries(
      ["Card", "CardContent", "CardHeader", "CardTitle"].map((name) => [
        name,
        wrapper,
      ]),
    ),
    "@/components/ui/dialog": {
      Dialog: ({ open, children }) => (open ? children : null),
      DialogContent: wrapper,
      DialogHeader: wrapper,
      DialogTitle: wrapper,
    },
    "@/components/ui/table": Object.fromEntries(
      [
        "Table",
        "TableBody",
        "TableCell",
        "TableHead",
        "TableHeader",
        "TableRow",
      ].map((name) => [name, wrapper]),
    ),
    "@/components/ui/tabs": Object.fromEntries(
      ["Tabs", "TabsContent", "TabsList", "TabsTrigger"].map((name) => [
        name,
        wrapper,
      ]),
    ),
  };
  const { AIManagement } = load(
    "../admin/features/admin-ai/AIManagement.tsx",
    mocks,
  );
  const html = renderToStaticMarkup(React.createElement(AIManagement));
  assert.match(html, /Configured provider/);
  assert.match(html, /Configure providers/);
  assert.doesNotMatch(html, /ciphertext|API_KEY|synthetic-registry-key/);
});
test("actual admin layout rejects signed-in non-admin accounts", async () => {
  const wrapper = ({ children }) => children;
  const { default: layout } = load("../admin/app/(main)/layout.tsx", {
    "@/auth": { auth: async () => ({ user: { role: "user" } }) },
    "next/navigation": {
      redirect: () => {
        throw new Error("ADMIN_ACCESS_DENIED");
      },
    },
    "@/lib/permissions": load("../admin/lib/permissions.ts"),
    "@/components/common/AdminSidebar": { AdminSidebar: wrapper },
    "@/components/common/AdminTopbar": { AdminTopbar: wrapper },
    "@/components/ui/sidebar": {
      SidebarInset: wrapper,
      SidebarProvider: wrapper,
    },
  });
  await assert.rejects(
    () => layout({ children: "Protected AI management" }),
    /ADMIN_ACCESS_DENIED/,
  );
});

// Shared composition regressions render the real package, not substitute controls.
test("compound cards keep headers and body as separate block boundaries", () => {
  const { AppCardRoot, AppCardHeader, AppCardContent } = load(
    "../../packages/ui/src/index.ts",
  );
  const html = renderToStaticMarkup(
    React.createElement(
      AppCardRoot,
      {},
      React.createElement(AppCardHeader, {}, "Metric"),
      React.createElement(AppCardContent, {}, "3200"),
    ),
  );
  assert.equal((html.match(/data-slot="card-content"/g) || []).length, 1);
  assert.match(html, /min-w-0/);
});
test("horizontal tabs stack their list above the content", () => {
  const { Tabs, TabsList, TabsTrigger, TabsContent } = load(
    "../../packages/ui/src/primitives/tabs.tsx",
  );
  const html = renderToStaticMarkup(
    React.createElement(
      Tabs,
      { defaultValue: "history" },
      React.createElement(
        TabsList,
        {},
        React.createElement(TabsTrigger, { value: "history" }, "History"),
      ),
      React.createElement(TabsContent, { value: "history" }, "Versions"),
    ),
  );
  assert.match(html, /data-orientation="horizontal"/);
  assert.match(html, /flex-col/);
});
test("custom select children expose the selected label and preserve form names", () => {
  const { AppSelect } = load("../../packages/ui/src/index.ts");
  const { SelectItem: AppSelectItem } = load(
    "../../packages/ui/src/primitives/select.tsx",
  );
  const html = renderToStaticMarkup(
    React.createElement(
      AppSelect,
      {
        name: "providerId",
        value: "provider-id",
        onValueChange: () => {},
        "aria-label": "Provider",
      },
      React.createElement(AppSelectItem, { value: "provider-id" }, "Google AI"),
    ),
  );
  assert.match(html, /Google AI/);
  assert.match(html, /name="providerId"/);
  assert.match(html, /aria-label="Provider"/);
});
test("pagination prevents moving beyond the first and final page", () => {
  const { AppPagination } = load("../../packages/ui/src/index.ts");
  const html = renderToStaticMarkup(
    React.createElement(AppPagination, {
      page: 1,
      totalPages: 1,
      onPageChange: () => {},
    }),
  );
  assert.match(
    html,
    /<button\b[^>]*aria-label="Previous page"[^>]*aria-disabled="true"/,
  );
  assert.match(
    html,
    /<button\b[^>]*aria-label="Next page"[^>]*aria-disabled="true"/,
  );
  assert.match(html, /Pagination/);
});

const attachmentsModule = load(
  "features/ai-editor/attachments.ts",
  transportHarness().mocks,
);
test("attachment formats and editing resource limits reject unsupported or oversized files", () => {
  for (const [name, mime] of [
    ["image.PNG", "image/png"],
    ["track.mp3", "audio/mpeg"],
    ["track.wav", "audio/wav"],
    ["track.m4a", "audio/mp4"],
    ["track.ogg", "audio/ogg"],
  ])
    assert.equal(
      attachmentsModule.validateAttachment({ name, size: 100 }),
      mime,
    );
  for (const file of [
    { name: "image.jpg", size: 100 },
    { name: "video.mp4", size: 100 },
    { name: "audio.mp3", size: 0 },
    { name: "image.png", size: 100 * 1024 * 1024 + 1 },
  ])
    assert.throws(
      () => attachmentsModule.validateAttachment(file),
      /Choose a PNG/,
    );
});
test("proposal transport forwards selected IDs as structured context and retains retries", async () => {
  const h = transportHarness(),
    hooks = load("features/ai-editor/queries.ts", h.mocks),
    options = hooks.useProposeEdit("clip", "plan");
  const body = {
    planId: "plan",
    prompt: "Use my image",
    requestId: "same-id",
    selectedAssetIds: ["image-1"],
  };
  await options.mutationFn(body);
  await options.mutationFn(body);
  assert.deepEqual(h.calls[0][1].selectedAssetIds, ["image-1"]);
  assert.equal(h.calls[0][1], h.calls[1][1]);
  assert.equal(options.retry, false);
});
test("editing composer exposes attachment removal, counts, multiline input and validation blocking", () => {
  const { StudioPromptComposer } = load(
    "features/ai-editor/StudioPromptComposer.tsx",
    transportHarness().mocks,
  );
  const html = renderToStaticMarkup(
    React.createElement(StudioPromptComposer, {
      prompt: "Use this image",
      onChange: () => {},
      onSubmit: () => {},
      disabled: false,
      sendDisabled: false,
      busy: false,
      assets: [],
      attachments: {
        items: [{ key: "a", name: "logo.png", status: "processing" }],
        blocked: true,
        error: "",
        select: () => {},
        addFiles: () => {},
        remove: () => {},
        retry: () => {},
      },
    }),
  );
  assert.match(html, /Remove logo.png from prompt/);
  assert.match(html, /Validating/);
  assert.match(html, /maxlength="4000"/i);
  assert.match(html, /Wait for validation/);
  assert.match(
    html,
    /<button\b[^>]*type="submit"[^>]*disabled=""[^>]*aria-label="Send"/,
  );
});
test("shared player renders custom controls, accessible loading and keyboard seeking without native controls", () => {
  const { StudioVideoPlayer } = load(
    "../../packages/ui/src/player/StudioVideoPlayer.tsx",
  );
  const html = renderToStaticMarkup(
    React.createElement(StudioVideoPlayer, {
      src: "/owned-preview.mp4",
      ariaLabel: "Edited preview",
      onError: () => {},
    }),
  );
  assert.match(html, /aria-label="Edited preview"/);
  assert.match(html, /aria-label="Video position"/);
  assert.match(html, /aria-label="Loading video"/);
  assert.doesNotMatch(html, /<video[^>]* controls/);
  assert.doesNotMatch(html, /Player options menu/);
});

test("generation URLs match the supported HTTPS preflight hosts", () => {
  const { generationSourceUrl } = load(
    "features/dashboard/generation-input.ts",
  );
  assert.equal(
    generationSourceUrl(" youtu.be/example "),
    "https://youtu.be/example",
  );
  assert.equal(
    generationSourceUrl("https://vimeo.com/123"),
    "https://vimeo.com/123",
  );
  for (const value of [
    "http://youtube.com/watch?v=example",
    "https://youtube.com.evil.test/video",
    "https://name:password@youtube.com/video",
    "file:///video.mp4",
    "invalid text",
  ])
    assert.throws(() => generationSourceUrl(value), /video link/);
});

test("existing clip media stage remains focusable for scoped playback shortcuts", () => {
  const { ClipMediaStage } = load(
    "../../packages/ui/src/player/ClipMediaStage.tsx",
  );
  const html = renderToStaticMarkup(
    React.createElement(ClipMediaStage, { src: "/owned.mp4" }),
  );
  assert.match(html, /tabindex="0" role="region" aria-label="Clip player"/);
});

test("conversation places linked proposals once and retains orphaned proposals", () => {
  const { conversationItems } = load("features/ai-editor/conversation.ts");
  const p1 = { _id: "p1", status: "pending" },
    p2 = { _id: "p2", status: "clarification" };
  const items = conversationItems(
    [
      { _id: "u", role: "user", content: "Edit" },
      { _id: "a", role: "assistant", content: "Review", proposalId: "p1" },
    ],
    [p1, p2],
  );
  assert.deepEqual(
    items.map((i) => i.key),
    ["u", "a", "proposal:p2"],
  );
  assert.equal(items[1].proposal, p1);
  assert.equal(items.filter((i) => i.proposal === p1).length, 1);
});
test("conversation follows only readers near the bottom", () => {
  const { followsConversation } = load("features/ai-editor/conversation.ts");
  assert.equal(followsConversation(0, 300, 1600), false);
  assert.equal(followsConversation(1230, 300, 1600), true);
});
test("clarifications render once by proposal identity even when the assistant text differs", () => {
  const { StudioConversation } = load(
    "features/ai-editor/StudioConversation.tsx",
  );
  const messages = [
    { _id: "u", role: "user", content: "Pause at the phrase" },
    {
      _id: "a",
      role: "assistant",
      proposalId: "p",
      content: "An older version of this question",
    },
    {
      _id: "a-copy",
      role: "assistant",
      proposalId: "p",
      content: "An older version of this question",
    },
  ];
  const html = renderToStaticMarkup(
    React.createElement(StudioConversation, {
      messages,
      proposals: [
        {
          _id: "p",
          status: "clarification",
          summary: "Which phrase or timestamp should I use?",
        },
      ],
      loading: false,
      generating: false,
      busy: false,
      onApprove() {},
      onSuggest() {},
    }),
  );
  assert.equal(
    (html.match(/Which phrase or timestamp should I use\?/g) || []).length,
    1,
  );
  assert.doesNotMatch(html, /An older version/);
  assert.match(html, /Pause at the phrase/);
  assert.match(html, /Answer in chat/);
});
test("compact composer model state explains unavailable editing without claiming a model", () => {
  const html = renderToStaticMarkup(
    React.createElement(selector.ModelSelector, {
      data: { ...availability, selectionAllowed: false, defaultModelId: null },
      selected: "auto",
      compact: true,
      loading: false,
      onChange: () => {},
    }),
  );
  assert.match(html, /AI unavailable/);
  assert.doesNotMatch(html, /administrator must configure|role="combobox"/);
});

test("admin AI subpages resolve the parent breadcrumb without matching unrelated paths", () => {
  let pathname = "/ai/providers";
  const { AdminTopbar } = load("../admin/components/common/AdminTopbar.tsx", {
    "next/navigation": { usePathname: () => pathname },
    "next-auth/react": {
      useSession: () => ({ data: { user: { email: "admin@example.test" } } }),
      signOut: () => {},
    },
    "./ThemeToggle": { ThemeToggle: () => null },
    "@/components/ui/sidebar": { SidebarTrigger: () => null },
    "@/components/ui/separator": { Separator: () => null },
    "@/lib/navigation": {
      navigation: [{ items: [{ href: "/ai", title: "AI Management" }] }],
    },
  });
  for (const section of ["providers", "models", "usage"]) {
    pathname = "/ai/" + section;
    const html = renderToStaticMarkup(React.createElement(AdminTopbar));
    assert.match(html, /AI Management/);
    assert.match(html, new RegExp(">" + section + "<"));
    assert.doesNotMatch(html, />Details</);
  }
  pathname = "/ai-unrelated";
  assert.match(
    renderToStaticMarkup(React.createElement(AdminTopbar)),
    />Details</,
  );
});

test("agent stage polling starts during submission and stops after terminal outcomes", () => {
  const h = transportHarness();
  let submitting = 1;
  h.mocks["@tanstack/react-query"].useIsMutating = () => submitting;
  const hooks = load("features/ai-editor/queries.ts", h.mocks);
  const active = hooks.useEditingState("clip", "plan");
  assert.equal(
    active.refetchInterval({ state: { data: { proposals: [] } } }),
    1500,
  );
  submitting = 0;
  const idle = hooks.useEditingState("clip", "plan");
  assert.equal(
    idle.refetchInterval({
      state: { data: { proposals: [{ status: "cancelled" }] } },
    }),
    false,
  );
  assert.equal(
    idle.refetchInterval({
      state: { data: { proposals: [{ status: "generating" }] } },
    }),
    1500,
  );
});

test("render status shows genuine encoding percentage and indeterminate upload phases", () => {
  const { StudioRenderStatus } = load(
    "features/ai-editor/StudioRenderStatus.tsx",
  );
  const props = { loading: false, busy: false, onCancel() {}, onRetry() {} };
  const encode = renderToStaticMarkup(
    React.createElement(StudioRenderStatus, {
      ...props,
      version: { status: "processing", phase: "encoding", progress: 64 },
    }),
  );
  assert.match(encode, /Encoding video — 64%/);
  assert.match(encode, /value="64"/);
  const upload = renderToStaticMarkup(
    React.createElement(StudioRenderStatus, {
      ...props,
      version: {
        status: "processing",
        phase: "uploading_preview",
        progress: 99,
      },
    }),
  );
  assert.match(upload, /Uploading preview/);
  assert.doesNotMatch(upload, /<progress/);
  const cancelled = renderToStaticMarkup(
    React.createElement(StudioRenderStatus, {
      ...props,
      version: { status: "cancelled", phase: "cancelled" },
    }),
  );
  assert.match(cancelled, /cancelled/i);
  assert.doesNotMatch(cancelled, /Retry render/);
  const failed = renderToStaticMarkup(
    React.createElement(StudioRenderStatus, {
      ...props,
      version: { status: "failed", retryable: true },
    }),
  );
  assert.match(failed, /Retry render/);
});

test("render treatment preserves the shared player and respects reduced motion", () => {
  const source = fs.readFileSync(
    path.join(root, "features/ai-editor/StudioPreviewPanel.tsx"),
    "utf8",
  );
  assert.match(source, /StudioVideoPlayer/);
  assert.doesNotMatch(source, /key=\{url\}|key=\{mode\}/);
  assert.match(source, /aria-busy=\{renderRunning\}/);
  const css = fs.readFileSync(
    path.join(root, "features/ai-editor/rendering.module.css"),
    "utf8",
  );
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /animation: none/);
});

test("automatic preview transport carries the exact saved revision and never retries an expensive request implicitly", async () => {
  const h = transportHarness(),
    hooks = load("features/ai-editor/queries.ts", h.mocks);
  const options = hooks.useRenderAction("plan", "preview");
  await options.mutationFn({ expectedRevision: 7 });
  assert.equal(h.calls[0][0], "/ai-editor/plans/plan/preview");
  assert.deepEqual(h.calls[0][1], { expectedRevision: 7 });
  assert.equal(options.retry, false);
});

test("latest valid conversation ignores archived and older sessions", () => {
  const { latestStudioSession } = load(
    "features/ai-editor/useStudioPreferences.ts",
  );
  assert.equal(
    latestStudioSession([
      { _id: "old", status: "active", updatedAt: "2026-10-12" },
      { _id: "latest", status: "active", updatedAt: "2026-10-15" },
      { _id: "archived", status: "archived", updatedAt: "2026-10-16" },
    ])._id,
    "latest",
  );
  assert.equal(latestStudioSession([]), undefined);
});

test("pagination highlights only the current page and shows a bounded visible range", () => {
  const { AppPagination } = load(
    "../../packages/ui/src/components/AppPagination.tsx",
  );
  const render = (page, count) =>
    renderToStaticMarkup(
      React.createElement(AppPagination, {
        variant: "activity",
        page,
        totalPages: 3,
        total: 28,
        pageSize: 12,
        visibleCount: count,
        itemLabel: "clips",
        onPageChange() {},
      }),
    );
  const last = render(3, 4);
  assert.match(last, /Showing 25–28 of 28 clips/);
  assert.match(
    last,
    /<button\b[^>]*aria-label="Next page"[^>]*aria-disabled="true"/,
  );
  const first = render(1, 12);
  assert.match(first, /Showing 1–12 of 28 clips/);
  for (const [markup, page] of [
    [first, 1],
    [last, 3],
  ]) {
    const active =
      markup.match(/<button\b[^>]*aria-current="page"[^>]*>/g) ?? [];
    assert.equal(active.length, 1);
    assert.match(active[0], new RegExp(`aria-label="Page ${page}"`));
    assert.ok(
      active[0].includes(
        "aria-[current=page]:bg-[var(--workspace-action,var(--primary))]",
      ),
    );
  }
});
test("workspace player is opt-in and retains shared playback controls", () => {
  const { StudioVideoPlayer } = load(
    "../../packages/ui/src/player/StudioVideoPlayer.tsx",
  );
  const render = (props) =>
    renderToStaticMarkup(
      React.createElement(StudioVideoPlayer, { src: "/preview.mp4", ...props }),
    );
  const workspace = render({
    dockedControls: true,
    fillWorkspace: true,
    showTopBar: false,
  });
  assert.match(workspace, /h-full w-full rounded-none border-0/);
  assert.match(workspace, /object-contain/);
  assert.match(workspace, /aria-label="Video position"/);
  assert.match(workspace, /aria-label="Enter fullscreen"/);
  assert.match(workspace, /data-controls-layout="docked"/);
  const editor = render({
    dockedControls: true,
    fillWorkspace: true,
    editorControls: true,
    showTopBar: false,
  });
  assert.match(editor, /data-controls-layout="editor"/);
  assert.match(editor, /aria-label="Video position"/);
  assert.match(editor, /aria-label="Enter fullscreen"/);
  assert.doesNotMatch(editor, /min-h-20/);
  assert.doesNotMatch(workspace, /data-controls-layout="editor"/);
  assert.doesNotMatch(render({}), /h-full w-full rounded-none border-0/);
});
