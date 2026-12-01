export interface ReadinessCheck {
  id: string;
  label: string;
  passed: boolean;
  weight: number;
  fix: string;
}

export interface ReadinessItem {
  id: string;
  title: string;
  url: string | null;
  adminUrl: string;
  score: number;
  checks: ReadinessCheck[];
}

export interface ReadinessIssueCount {
  id: string;
  label: string;
  fix: string;
  failing: number;
}

export interface ReadinessReport {
  score: number;
  total: number;
  items: ReadinessItem[];
  issues: ReadinessIssueCount[];
}
