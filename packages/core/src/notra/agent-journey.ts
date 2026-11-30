import { classifyUserAgent } from "@usenotra/sdk/classify";
import { getJourneyId, mintJourneyId, tagMarkdownLinks } from "@usenotra/sdk/markdown";

export const isAiAgent = (userAgent: string | null | undefined) => classifyUserAgent(userAgent ?? "") !== null;

export const journeyIdFrom = (requestUrl: string) => getJourneyId(requestUrl);

/**
 * Adds a Notra journey id to same-host links, so a visit from a link the agent cites joins the agent's journey.
 */
export const tagAgentMarkdown = (markdown: string, requestUrl: string, host: string) =>
  tagMarkdownLinks(markdown, getJourneyId(requestUrl) ?? mintJourneyId(), { host });
