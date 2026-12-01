export interface TextResponseOptions {
  status?: number;
  personalized?: boolean;
  vary?: string;
}

export interface RenderedMarkdown {
  markdown: string;
  host: string;
}
