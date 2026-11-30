import { ProjectWorkspace } from "@/features/projects/ProjectWorkspace";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ suggestion?: string | string[] }>;
}) {
  const [{ id }, { suggestion }] = await Promise.all([params, searchParams]);
  const suggestionId = typeof suggestion === "string" ? suggestion : undefined;
  return (
    <ProjectWorkspace
      key={`${id}:${suggestionId ?? ""}`}
      id={id}
      suggestionId={suggestionId}
    />
  );
}
