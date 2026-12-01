export interface RobotsRule {
  allow: boolean;
  path: string;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
}

export interface RobotsFile {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export interface RobotsVerdict {
  allowed: boolean;
  matchedAgent: string | null;
  matchedRule: RobotsRule | null;
}
