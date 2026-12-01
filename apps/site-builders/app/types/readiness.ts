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

export interface ProductInput {
  readonly id: string;
  readonly title: string;
  readonly url: string | null;
  readonly adminUrl: string;
  readonly descriptionHtml: string;
  readonly metaDescription?: string | null | undefined;
  readonly imageAlts: ReadonlyArray<string | null>;
  readonly hasCategory?: boolean | undefined;
  readonly hasBrand?: boolean | undefined;
  readonly hasIdentifier?: boolean | undefined;
  readonly published: boolean;
}

export interface ArticleInput {
  readonly id: string;
  readonly title: string;
  readonly url: string | null;
  readonly adminUrl: string;
  readonly html: string;
  readonly excerpt?: string | null | undefined;
  readonly hasAuthor?: boolean | undefined;
  readonly coverAlt?: string | null | undefined;
}

export interface BlogSource {
  readonly id: string;
  readonly name: string;
}
