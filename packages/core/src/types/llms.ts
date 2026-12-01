export interface LlmsTxtLink {
  title: string;
  url: string;
  description?: string | null;
}

export interface LlmsTxtSection {
  title: string;
  links: LlmsTxtLink[];
}

export interface LlmsTxtInput {
  title: string;
  summary?: string | null;
  details?: string | null;
  sections: LlmsTxtSection[];
}
