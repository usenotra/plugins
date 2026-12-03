# Notra for Framer

Framer plugin for [Notra](https://usenotra.com).

- **CMS import** (`configureManagedCollection`, `syncManagedCollection`): imports Notra blog posts or changelogs into a managed collection with title, slug, content, excerpt, cover image, tags, authors, dates, featured, noindex and status. Notra drafts become Framer drafts. Syncing from the CMS refreshes the collection without opening the UI.
- **GEO** (`canvas`): connects the site to a Notra project, adds the published domain to the project, installs notra.js in the site's head through Framer custom code, shows web analytics (visitors, page views, visitors from AI assistants, daily views, top pages, sources, countries and devices, compared with the previous 30 days), AI crawler, assistant and referral traffic plus AI visibility for the last 30 days, and scores the published items of any CMS collection with a rich text field for AI readiness (length, headings, question headings, direct answer, lists, internal links, sources, image alt text).

The plugin stores the Notra API key in the project's plugin data and shares it between both modes. Collections set up with the old plugin keep syncing with their stored key until the project is connected.

## Development

```bash
bun install
cd apps/framer
bun run dev
```

Then [open the plugin in Framer](https://www.framer.com/developers/plugins/quick-start#opening-in-framer). In development the Notra API goes through the Vite proxy at `/api/notra` to avoid CORS.

`bun run pack` builds `plugin.zip` for the Framer marketplace. Bumping `version` in `package.json` on `main` releases it through `.github/workflows/framer-release.yml`.

## Production CORS

The Notra API must allow requests from the plugin origins `https://8dd854.plugins.framercdn.com` and `https://8dd854-[versionId].plugins.framercdn.com`.

## Not in the Framer plugin

The crawlability check and llms.txt from the store plugins need a server: browsers can't send AI crawler user agents or read other sites' robots.txt, and Framer plugins can't serve files at the site root.
