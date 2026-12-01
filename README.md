# Notra plugins

Notra for Shopify, WooCommerce, Framer, Webflow and Wix. The store plugins show a merchant whether AI assistants can read their store, how ready their products and blog posts are to be quoted, how much AI traffic and revenue they get, and how often ChatGPT, Claude, Gemini and Perplexity mention them.

| Package              | What it is                                                                                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/shopify`       | Embedded Shopify app on React Router with Polaris web components, Prisma on Postgres and a theme app extension                                                                                                 |
| `apps/woocommerce`   | WordPress plugin, PHP 7.4+, WooCommerce 8.5+                                                                                                                                                                   |
| `apps/framer`        | Framer plugin: imports Notra posts into CMS collections, installs notra.js, shows web analytics, AI traffic and visibility and checks CMS articles for AI readiness                                            |
| `apps/site-builders` | One React Router app for the Webflow Marketplace and the Wix App Market: AI visibility, crawl check, blog and product readiness, notra.js install and llms.txt. See [its README](apps/site-builders/README.md) |
| `packages/core`      | Shared Effect v4 code: AI agent data, robots.txt parser, AI referral detection, crawl checker, llms.txt builder and the Notra client on `@usenotra/sdk`                                                        |

## Features

| Feature                                                                                                                                        | Shopify                                                                 | WooCommerce                                                                                                                                              | Needs a Notra account |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Can AI crawl your store? robots.txt per AI crawler, live requests with their user agents, sitemap, llms.txt, noindex, schema, server rendering | Yes                                                                     | Yes                                                                                                                                                      | No                    |
| Product readiness: description, specs, alt text, brand, category, GTIN                                                                         | Yes                                                                     | Yes                                                                                                                                                      | No                    |
| Blog readiness: direct answer, question headings, lists, product links, sources, author                                                        | Yes                                                                     | Yes                                                                                                                                                      | No                    |
| llms.txt plus a Markdown version of every product                                                                                              | App proxy at `/apps/notra/llms.txt`. Shopify serves its own `/llms.txt` | Rewrite rules at `/llms.txt` and `/notra/products/{slug}.md`                                                                                             | No                    |
| Revenue from AI assistants                                                                                                                     | `orders/create` webhook and a 60-day backfill from customer journeys    | WooCommerce order attribution                                                                                                                            | No                    |
| AI referral and page view tracking with notra.js                                                                                               | Theme app embed                                                         | `wp_head`                                                                                                                                                | Yes                   |
| AI crawler tracking                                                                                                                            | Only on the app proxy URLs, because Shopify exposes no server logs      | Storefront pages, llms.txt, sitemaps and Store API reads by AI agents. Sent after the response on PHP-FPM; without it only known agents and AI referrals | Yes                   |
| AI traffic and visibility reports                                                                                                              | Yes                                                                     | Yes                                                                                                                                                      | Yes                   |
| AI visibility: manage prompts and competitors, run scans, see each assistant's latest answer per prompt                                        | AI visibility page                                                      | AI visibility tab                                                                                                                                        | Yes                   |
| Organization and WebSite JSON-LD                                                                                                               | Theme app embed setting, off by default                                 | Left to the theme and SEO plugins                                                                                                                        | No                    |

### How this compares

- **Profound** has no Shopify app. Agent analytics on Shopify run through Nostra's edge proxy or Hydrogen log drains on Shopify Plus.
- **Peec AI** imports a catalog from a pasted store domain and reads revenue from GA4. There is no installed app.
- **Otterly** takes uploaded logs and Cloudflare exports and has no Shopify integration.
- **Native apps** (Cuebase, GEOly, Naridon) do catalog audits, schema fixes and pixel-based AI referral tracking.

These plugins cover the audit features of the native apps for free and add Notra's tracking and visibility on top. Shopify stores on Hydrogen can also use `@usenotra/sdk/react-router` middleware for full crawler tracking.

## Development

```bash
bun install
bun run check-types
bun run build
```

### Shopify

```bash
cp apps/shopify/.env.example apps/shopify/.env
cd apps/shopify && bun run dev
```

`shopify app dev` asks you to log in to a Partner account and link or create the app, then fills `client_id` in `shopify.app.toml`. Set `DATABASE_URL` to a Postgres database and `ENCRYPTION_KEY` to 32 random bytes in base64 (`openssl rand -base64 32`). `NOTRA_API_URL`, `NOTRA_INGEST_URL` and `NOTRA_DASHBOARD_URL` are optional origins without a path; leave them empty for production.

Before App Store review, request protected customer data access for the `orders/create` webhook and the orders backfill.

### Framer

See [apps/framer/README.md](apps/framer/README.md).

### Webflow and Wix

See [apps/site-builders/README.md](apps/site-builders/README.md).

### WooCommerce

```bash
cd apps/woocommerce
bun run build
```

This copies the shared AI agent data into the plugin and writes `dist/notra-for-woocommerce.zip`. To try it locally, run WordPress Playground with WooCommerce and mount `notra-for-woocommerce` into `wp-content/plugins`.
