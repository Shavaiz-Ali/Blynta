/* eslint-disable @typescript-eslint/no-require-imports -- Matches the app's existing TypeScript test harness. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { load } = require("./app-shell-harness.cjs");

const { projectApproval } = load("features/projects/approval.ts");
const { generationSourceUrl } = load("features/dashboard/generation-input.ts");
const sourceUrl = "https://www.youtube.com/watch?v=video";
const billing = {
  sourceSeconds: 1800,
  maxOutputSeconds: 160,
  available: 100,
  totalCredits: 18,
  pricingVersion: "v1",
  canProceed: true,
  enabled: true,
};
const input = {
  sourceUrl,
  durationRange: "short",
  settings: { stylePreset: "meme", instruction: "Find funny moments" },
  reviewProjectId: "older-project",
};

test("creation takes the exact estimate authorization and omits estimate-only fields", () => {
  assert.deepEqual(projectApproval(input, { billing }, "operation"), {
    sourceUrl,
    durationRange: "short",
    settings: input.settings,
    approval: {
      operationId: "operation",
      sourceSeconds: 1800,
      maxOutputSeconds: 160,
      authorizedCredits: 18,
      pricingVersion: "v1",
    },
  });
  const long = {
    sourceUrl,
    durationRange: "5-10",
    settings: { instruction: "A topic" },
  };
  assert.equal(
    projectApproval(
      long,
      { billing: { ...billing, maxOutputSeconds: 0 } },
      "operation",
    ).approval.maxOutputSeconds,
    0,
  );
});

test("each duration only accepts its supported HTTPS source platforms", () => {
  assert.equal(
    generationSourceUrl("youtu.be/video", "short"),
    "https://youtu.be/video",
  );
  for (const range of ["5-10", "10-20"]) {
    assert.equal(
      generationSourceUrl("vimeo.com/123", range),
      "https://vimeo.com/123",
    );
  }
  assert.throws(
    () => generationSourceUrl("vimeo.com/123", "short"),
    /YouTube HTTPS/,
  );
  assert.throws(
    () => generationSourceUrl("http://vimeo.com/123", "5-10"),
    /HTTPS/,
  );
});

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function approvalHarness(options) {
  const slots = [];
  let cursor = 0;
  const { useProjectApproval } = load(
    "features/projects/use-project-approval.ts",
    {
      react: {
        useRef(initial) {
          const key = cursor++;
          return (slots[key] ??= { current: initial });
        },
        useState(initial) {
          const key = cursor++;
          if (!(key in slots)) slots[key] = initial;
          return [
            slots[key],
            (value) => {
              slots[key] = value;
            },
          ];
        },
      },
      "@tanstack/react-query": { useQueryClient: () => ({}) },
      "@/config/axiosClient": { ApiError },
      "@/features/billing/queries": { invalidateCurrentUser() {} },
      "./approval": load("features/projects/approval.ts"),
    },
  );
  return () => {
    cursor = 0;
    return useProjectApproval({ approve: projectApproval, ...options });
  };
}

test("a timeout replays one exact request even after dismissing and reopening review", async () => {
  const submissions = [];
  let estimates = 0;
  const render = approvalHarness({
    estimate: async () => {
      estimates++;
      return { billing };
    },
    submit: async (body) => {
      submissions.push(body);
      if (submissions.length === 1) throw new ApiError("Timeout");
      return { id: "project" };
    },
    onSuccess() {},
  });
  await render().request(input);
  const review = render();
  await Promise.all([review.confirm(), review.confirm()]);
  assert.equal(submissions.length, 1);
  assert.equal(render().review.ambiguous, true);
  render().dismiss();
  await render().request(input);
  await render().confirm();
  assert.equal(estimates, 1);
  assert.equal(submissions[0], submissions[1]);
  assert.equal(render().review, undefined);
});

test("changed inputs discard the previous approval and stale pricing requires a second confirmation", async () => {
  const submissions = [];
  let pricingVersion = "v1";
  const render = approvalHarness({
    estimate: async () => ({ billing: { ...billing, pricingVersion } }),
    submit: async (body) => {
      submissions.push(body);
      if (body.approval.pricingVersion === "v1") {
        pricingVersion = "v2";
        throw new ApiError("Review the current credit estimate", 409);
      }
      return { id: "project" };
    },
    onSuccess() {},
  });
  await render().request(input);
  const original = render().review.body.approval.operationId;
  render().invalidate();
  assert.equal(render().review, undefined);
  await render().request({ ...input, settings: { stylePreset: "sad" } });
  await render().confirm();
  assert.equal(submissions.length, 1);
  assert.notEqual(submissions[0].approval.operationId, original);
  await render().confirm();
  assert.equal(submissions[1].approval.pricingVersion, "v2");
  assert.notEqual(
    submissions[0].approval.operationId,
    submissions[1].approval.operationId,
  );
});

test("Projects transport keeps cursor and export identity on the unified routes", async () => {
  const requests = [];
  const { createProjectsApi } = load(
    "../../packages/api-client/src/projects.ts",
  );
  const api = createProjectsApi({
    async get(path, config) {
      requests.push({ path, config });
      return { data: { items: [], nextCursor: null } };
    },
    async post(path, body) {
      requests.push({ path, body });
      return { data: { id: "new-export", originClipId: "suggestion" } };
    },
  });
  await api.list({ after: "old-project", limit: 12 });
  await api.clips("project", { after: "suggestion" });
  const exported = await api.export("project", "suggestion", {
    startTime: 20,
    endTime: 380,
    captions: true,
    approval: {
      operationId: "operation",
      pricingVersion: "v1",
      authorizedCredits: 8,
    },
  });
  await api.retryClip("project", exported.id, 2);
  await api.media("project", exported.id);
  await api.download("project", exported.id, "download-action");
  assert.deepEqual(
    requests.map(({ path }) => path),
    [
      "/projects",
      "/projects/project/clips",
      "/projects/project/clips/suggestion/export",
      "/projects/project/clips/new-export/retry",
      "/projects/project/clips/new-export/download",
      "/projects/project/clips/new-export/download",
    ],
  );
  assert.deepEqual(requests[0].config.params, {
    after: "old-project",
    limit: 12,
  });
  assert.deepEqual(requests[1].config.params, { after: "suggestion" });
  assert.deepEqual(requests[3].body, { attempt: 2 });
  assert.deepEqual(requests[5].body, { actionId: "download-action" });
});
