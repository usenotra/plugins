export const NOTRA_DASHBOARD_URL = "https://app.usenotra.com";

export const NOTRA_PROJECTS_PATH = "/v1/projects";

export const notraTrackedDomainsPath = (projectId: string) =>
  `${NOTRA_PROJECTS_PATH}/${encodeURIComponent(projectId)}/geo/traffic/tracked-domains`;
