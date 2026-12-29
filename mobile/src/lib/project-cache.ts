import type { ProjectDetail, ProjectSummary } from "./data";

type CachedProject = {
  project: ProjectDetail;
  assigned?: boolean;
};

// Keeps the project list card visible on the detail screen immediately while
// the full project and gear list load in the background.
const cache = new Map<string, CachedProject>();

export function rememberProject(
  project: ProjectSummary | ProjectDetail,
  assigned?: boolean,
): void {
  const detail = project as Partial<ProjectDetail>;
  const previous = cache.get(project.id);
  cache.set(project.id, {
    project: {
      ...project,
      notes: detail.notes ?? null,
      gmap_url: detail.gmap_url ?? null,
      created_by: detail.created_by ?? null,
      pm_name: detail.pm_name ?? null,
      crew_names: detail.crew_names ?? [],
    },
    assigned: assigned ?? previous?.assigned,
  });
}

export function getCachedProject(id: string): CachedProject | undefined {
  return cache.get(id);
}

export function clearProjectCache(): void {
  cache.clear();
}
