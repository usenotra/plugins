import type { RobotsFile, RobotsGroup, RobotsRule, RobotsVerdict } from "../types/robots";

export function parseRobots(text: string): RobotsFile {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let collectingAgents = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const separator = line.indexOf(":");
    if (separator === -1) {
      continue;
    }
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (field === "sitemap") {
      if (value) {
        sitemaps.push(value);
      }
      continue;
    }

    if (field === "user-agent") {
      if (!current || !collectingAgents) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      collectingAgents = true;
      continue;
    }

    if ((field === "allow" || field === "disallow") && current) {
      collectingAgents = false;
      if (field === "disallow" && value === "") {
        continue;
      }
      current.rules.push({ allow: field === "allow", path: value });
    }
  }

  return { groups, sitemaps };
}

function ruleMatches(rule: RobotsRule, path: string) {
  const anchored = rule.path.endsWith("$");
  const pattern = anchored ? rule.path.slice(0, -1) : rule.path;
  if (!pattern.includes("*")) {
    return anchored ? path === pattern : path.startsWith(pattern);
  }
  const source = pattern
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(path);
}

function groupForAgent(robots: RobotsFile, token: string) {
  const normalized = token.toLowerCase();
  const exact = robots.groups.filter((group) => group.agents.includes(normalized));
  if (exact.length > 0) {
    return { agent: token, rules: exact.flatMap((group) => group.rules) };
  }
  const wildcard = robots.groups.filter((group) => group.agents.includes("*"));
  if (wildcard.length > 0) {
    return { agent: "*", rules: wildcard.flatMap((group) => group.rules) };
  }
  return null;
}

export function evaluateRobots(robots: RobotsFile, token: string, path: string): RobotsVerdict {
  const group = groupForAgent(robots, token);
  if (!group) {
    return { allowed: true, matchedAgent: null, matchedRule: null };
  }

  let best: RobotsRule | null = null;
  for (const rule of group.rules) {
    if (!ruleMatches(rule, path)) {
      continue;
    }
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) {
      best = rule;
    }
  }

  return { allowed: best ? best.allow : true, matchedAgent: group.agent, matchedRule: best };
}
