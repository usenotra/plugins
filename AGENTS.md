# AGENTS.md

Notra's plugins: a Bun + Turborepo monorepo.

- `apps/shopify`: embedded Shopify app (React Router, Polaris web components, Prisma on Postgres).
- `apps/woocommerce`: WordPress plugin in PHP (`notra-for-woocommerce/`).
- `apps/framer`: Framer plugin (React, Vite, Effect services run through `src/runtime.ts`).
- `apps/site-builders`: one server app for Webflow (Data Client, OAuth) and Wix (self-hosted dashboard iframe), React Router and Prisma on Postgres. Platform code lives in `services/webflow*.server.ts` and `services/wix*.server.ts`; everything else is shared.
- `packages/core`: shared TypeScript in Effect v4: AI agent list, robots.txt parser, AI referral detection, crawl checker, llms.txt builder, and the Notra client built on `@usenotra/sdk`.

`packages/core/data/ai-agents.json` is the single source for AI crawler tokens, user agents and AI referrer hosts, and `packages/core/data/plugin-policy.json` for rules both plugins share: the report window, prompt length limits, answer paging and crawl block signals. The Shopify app imports them through core; the WooCommerce build copies them into the plugin (`bun run sync-data`). Edit only those files.

## Learning more about Effect

This repository uses the Effect Typescript library.

Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.

If you need to learn more about particular Effect apis and concepts that the
guide doesn't cover, search through the source code in `node_modules/effect/src`.

## Conventions

- Server-side TypeScript is Effect: services with `Context.Service` and layers, `Effect.fn` for functions, `Schema` for every parse of untrusted data (GraphQL, webhooks, forms, stored JSON). Routes run programs through `app/runtime.server.ts` (`runApp`, `runWithAdmin`).
- Call Notra through `@usenotra/sdk`, wrapped by `NotraClients` and `GeoIngest` in core. Don't hand-write Notra HTTP calls in TypeScript.
- Types live in `types/`, schemas in `schemas/`, constants in `constants/`, pure helpers in `utils/`.
- No code comments. No type assertions.
- Run `bun run check-types` and `bun run build` before pushing. Lint PHP with `bun run --filter @notra-plugins/woocommerce lint`.
