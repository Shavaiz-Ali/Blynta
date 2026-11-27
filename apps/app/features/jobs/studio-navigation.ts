/** Cross-app navigation uses the configured Studio origin and carries no tokens. */
export function studioHomeUrl(configuredUrl: string | undefined) {
  if (!configuredUrl) return undefined;
  try {
    const url = new URL(configuredUrl);
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.origin;
  } catch {
    return undefined;
  }
}

export function studioEditorUrl(
  projectId: string,
  configuredUrl: string | undefined,
) {
  if (!configuredUrl || !/^[a-f\d]{24}$/i.test(projectId))
    throw new Error("Studio destination unavailable");
  const origin = studioHomeUrl(configuredUrl);
  if (!origin) throw new Error("Invalid Studio destination");
  return new URL(`/editor/${projectId}`, origin).href;
}
