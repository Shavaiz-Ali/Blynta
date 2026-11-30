/* eslint-disable @typescript-eslint/no-require-imports -- Matches the app's existing TypeScript test harness. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { load } = require("./app-shell-harness.cjs");

test("opening preview uses GET and an intentional download uses POST", async () => {
  const calls = [];
  const { createProjectsApi } = load(
    "../../packages/api-client/src/projects.ts",
  );
  const api = createProjectsApi({
    async get(path) {
      calls.push({ method: "GET", path });
      return { data: { url: "https://example.test/preview" } };
    },
    async post(path, body) {
      calls.push({ method: "POST", path, body });
      return { data: { url: "https://example.test/download" } };
    },
  });
  await api.media("video", "clip");
  await api.media("video", "clip");
  await api.download("video", "clip", "explicit-click");
  assert.deepEqual(calls, [
    { method: "GET", path: "/projects/video/clips/clip/download" },
    { method: "GET", path: "/projects/video/clips/clip/download" },
    {
      method: "POST",
      path: "/projects/video/clips/clip/download",
      body: { actionId: "explicit-click" },
    },
  ]);
});

test("download prevents duplicate clicks and reuses a timed-out action ID", async (t) => {
  const calls = [];
  const opened = [];
  const { useProjectDownload } = load("features/projects/ProjectMedia.tsx", {
    react: {
      useState: (value) => [value, () => {}],
      useRef: (value) => ({ current: value }),
    },
    "@blynta/ui": {},
    "@blynta/ui/player": {},
    "@blynta/ui/primitives/sonner": { toast: { success() {} } },
    "@/config/axiosClient": {
      ApiError: class extends Error {},
      projectsApi: {
        async download(projectId, clipId, actionId) {
          calls.push({ projectId, clipId, actionId });
          if (calls.length === 1) throw new Error("Connection timed out");
          return { url: "https://example.test/download" };
        },
      },
    },
  });
  const anchor = {
    click() {
      opened.push(anchor.href);
    },
  };
  globalThis.document = { createElement: () => anchor };
  t.after(() => {
    delete globalThis.document;
  });

  const download = useProjectDownload("video", "clip");
  await Promise.all([download.download(), download.download()]);
  assert.equal(calls.length, 1);
  await download.download();
  assert.deepEqual(calls[0], calls[1]);
  await download.download();
  assert.notEqual(calls[1].actionId, calls[2].actionId);
  assert.deepEqual(opened, [
    "https://example.test/download",
    "https://example.test/download",
  ]);
});
