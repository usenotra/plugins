export interface ReadinessCheck {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly weight: number;
  readonly fix: string;
}

export interface ReadinessItem {
  readonly id: string;
  readonly title: string;
  readonly score: number;
  readonly checks: readonly ReadinessCheck[];
}

export interface ReadinessIssue {
  readonly id: string;
  readonly label: string;
  readonly fix: string;
  readonly failing: number;
}

export interface ReadinessReport {
  readonly score: number;
  readonly total: number;
  readonly items: readonly ReadinessItem[];
  readonly issues: readonly ReadinessIssue[];
}

export interface ReadinessArticle {
  readonly id: string;
  readonly title: string;
  readonly html: string;
  readonly hasImageAlt: boolean | null;
}

export interface ReadinessCollectionOption {
  readonly id: string;
  readonly name: string;
  readonly bodyFieldId: string;
  readonly bodyFieldName: string;
}
