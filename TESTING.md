# Testing the plugins

This guide takes both plugins from "it builds" to "it works in a real store". Work through it in order: the shared core first, then WooCommerce (fastest to run locally), then Shopify.

Never use production credentials or customer data. Use a Notra test workspace with the GEO plan and a key created only for this.

## 0. Setup

```bash
cd plugins
bun install
bun run check-types
bun run build
bun run --filter @notra-plugins/woocommerce lint
bun run --filter @notra-plugins/woocommerce test
```

The builds, type checks, PHP lint and offline crawl tests should pass before you start.

You need:

- A Notra API key (`ntra_...`) with read and write access, from **API Keys** in the dashboard of a test workspace.
- A GEO project in that workspace with finished settings, or let the plugins create one.
- For Shopify: a Shopify Partner account, a development store and Postgres (Docker is fine).

To point either plugin at a local Notra instead of production:

| Plugin      | API                                               | Ingest                                                    |
| ----------- | ------------------------------------------------- | --------------------------------------------------------- |
| Shopify     | `NOTRA_API_URL` in `apps/shopify/.env`            | `NOTRA_INGEST_URL`                                        |
| WooCommerce | `define('NOTRA_API_URL', ...)` in `wp-config.php` | `define('NOTRA_INGEST_URL', 'http://.../api/geo/ingest')` |

Note the differences: Shopify takes the API and ingest origins (the SDK adds `/v1`), WooCommerce takes the API URL with `/v1` and the full ingest URL.

## 1. Shared core

Run the crawl checker against any public site to see a real report:

```ts
// packages/core/smoke.tmp.ts (delete after)
import { Effect } from "effect";
import { CrawlChecker } from "@notra-plugins/core/crawl";

const report = await Effect.runPromise(
  Effect.flatMap(Effect.service(CrawlChecker), (checker) =>
    checker.run({ baseUrl: "https://example.com", samplePages: [] }),
  ).pipe(Effect.provide(CrawlChecker.layer)),
);
console.log(report.score, report.site, report.agents);
```

```bash
cd packages/core && bun smoke.tmp.ts && rm smoke.tmp.ts
```

Try it against a store you know blocks GPTBot in robots.txt and one behind Cloudflare bot protection. GPTBot should show as `intentional` (training crawler) and search crawlers as `blocked`.

## 2. WooCommerce

### Start a test store

The quickest way is WordPress Playground, which needs no PHP install:

```bash
cd apps/woocommerce && bun run sync-data
mkdir -p /tmp/wpp && cd /tmp/wpp && npm i @wp-playground/cli
```

Save this as `/tmp/wpp/blueprint.json`:

```json
{
  "landingPage": "/wp-admin/admin.php?page=notra",
  "preferredVersions": { "php": "8.3", "wp": "latest" },
  "login": true,
  "steps": [
    {
      "step": "installPlugin",
      "pluginData": { "resource": "wordpress.org/plugins", "slug": "woocommerce" },
      "options": { "activate": true }
    },
    { "step": "activatePlugin", "pluginPath": "notra-for-woocommerce/notra-for-woocommerce.php" },
    { "step": "setSiteOptions", "options": { "permalink_structure": "/%postname%/" } }
  ]
}
```

```bash
npx wp-playground-cli server --port=9412 --blueprint=blueprint.json \
  --mount="$PWD/../path/to/plugins/apps/woocommerce/notra-for-woocommerce:/wordpress/wp-content/plugins/notra-for-woocommerce"
```

Open `http://127.0.0.1:9412/wp-admin/admin.php?page=notra`. Playground resets on restart, so for anything longer (orders, several days of traffic) install the zip from `apps/woocommerce/dist` on a LocalWP or staging site instead.

Add a few products and posts with different quality: one product with a 150 word description, attributes, alt text and a GTIN, one with a single sentence. One post with question headings and product links, one short post.

### Without a Notra account

| Test                      | How                                                                                                 | Expected                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| llms.txt                  | Open `/llms.txt`                                                                                    | Markdown with categories, products, posts and pages. No Cart, Checkout or My account |
| Product Markdown          | Click a product link in llms.txt                                                                    | Price, availability, SKU, categories, specifications and description                 |
| Unknown product           | `/notra/products/nope.md`                                                                           | 404                                                                                  |
| Turn off llms.txt         | Settings tab, **Turn off**                                                                          | `/llms.txt` no longer serves the file                                                |
| Crawl check               | AI crawlability tab, **Run check**. Watch progress in batches of up to three requests.              | All agents allowed and Product schema found on a default install                     |
| Interrupted check         | Stop a check by reloading the tab, then run it again                                                | The last completed report stays visible until the new check finishes                 |
| Failed request            | Simulate a timeout in the offline crawl test                                                        | The affected agent shows as unverified                                               |
| Synthetic visits          | Run a check on a connected test store                                                               | The plugin’s own requests do not appear as AI traffic                                |
| Blocked crawler           | Add `User-agent: PerplexityBot` / `Disallow: /` to robots.txt (Yoast or a physical file), run again | PerplexityBot shows **Blocked** with the rule                                        |
| Discourage search engines | Settings > Reading, tick it, run again                                                              | "Search engine visibility is on" fails                                               |
| Product readiness         | Product readiness tab, **Scan products**                                                            | The good product scores high, the thin one low with the missing checks listed        |
| Blog readiness            | Blog readiness tab, **Scan blog**                                                                   | Same for posts                                                                       |

After any permalink change, re-save Settings > Permalinks if `/llms.txt` returns 404.

### AI revenue

WooCommerce order attribution must be on (WooCommerce > Settings > Advanced > Features). Enable a test payment method such as Cash on delivery.

1. In a private window open `/?utm_source=chatgpt.com`, add a product to the cart and check out.
2. Do the same with no UTM parameter as a control.
3. AI revenue tab, **Refresh**.

Expected: one order attributed to ChatGPT, the control order ignored. The result is cached for an hour, so use **Refresh** after each test order. A real ChatGPT referrer can't be faked from a browser, so the referrer path is covered only by the UTM test unless you click a link from an actual ChatGPT answer.

### With a Notra account

1. Settings tab: paste the API key, **Connect**. A wrong key should show "Notra rejected this API key".
2. Pick a project or **Create a new project for this store**, then **Start tracking**.
3. In Notra, check that the store's hostname was added to the project's tracked domains.
4. View the storefront source: there should be a `notra.js` script tag with `data-key="nwk...."`.

Crawler tracking only works on a public URL, because Notra drops hosts it doesn't track and won't accept `127.0.0.1`. Use a staging site or expose the local site with a tunnel and add that hostname to the project's tracked domains. Then:

```bash
STORE=https://your-staging-store.example
curl -s -o /dev/null -A "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot" $STORE/
curl -s -o /dev/null -A "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)" $STORE/llms.txt
curl -s -o /dev/null -A "Mozilla/5.0 (Macintosh) Chrome/142.0.0.0 Safari/537.36" -e "https://chatgpt.com/" $STORE/shop/
curl -s -o /dev/null -A "Mozilla/5.0 (Macintosh) Chrome/142.0.0.0 Safari/537.36" $STORE/
```

Expected in Notra's AI traffic log within a minute: GPTBot on `/`, Claude-User on `/llms.txt`, one ChatGPT referral, and nothing for the plain browser request. A Chrome user agent without the `Sec-CH-UA` and `Sec-Fetch-Mode` headers a real Chrome sends is stored as a browser-imitating agent, which Notra hides in the dashboard. Browsers only send those headers over HTTPS, so on a plain-HTTP store the plugin leaves them out and such requests count as human. Then check the Overview tab shows the totals.

Also check:

- The `llms.txt` and product Markdown served to Claude-User have `?ntr=` on every Markdown link to the store and `Cache-Control: private, no-store`. Images, code and links to other sites stay unchanged. A browser that opens one of those links shows up in the same journey under **Journeys** in Notra. A browser user agent gets the untagged, cacheable file.
- `curl -A "Mozilla/5.0 (compatible; OAI-SearchBot/1.0)" $STORE/wp-json/wc/store/v1/products` is logged. Store API requests from browsers are not.
- `/wp-sitemap.xml` and `/robots.txt` fetched by a crawler are logged.

Cloudflare's bot protection answers spoofed AI crawler user agents with 403 before they reach WordPress, and quick tunnels from `cloudflared` do the same. Send those requests to the origin with a `Host` header instead.

Test this on two kinds of hosting. With PHP-FPM, the plugin sends every request after the response is flushed. Without `fastcgi_finish_request` (Apache mod_php, some Playground setups) it only sends requests that look like bots or come from AI referrers, and doesn't wait for the answer. In both cases page load times shouldn't change.

**Disconnect** should remove the script tag and stop tracking.

### AI visibility

1. With no prompts, the tab shows "No scans yet" and the add form. Add two prompts on separate lines and one that is already tracked: the notice says how many were added and skipped. A line shorter than 8 characters is rejected before anything is sent.
2. **Pause** a prompt: it shows "Paused" and the button turns into **Resume**. **Remove** asks for confirmation.
3. **Run scan now** starts a scan and the tab shows it as running. The tab reloads every 15 seconds until the scan ends, then shows **Run scan now** again. A second start while one runs shows "A scan is already running". After it finishes, each prompt shows a badge per assistant, such as "ChatGPT: #2, linked", and the assistant table fills in.
4. Add a competitor as `https://www.example.com/en`: the website column shows `example.com`. **Find competitors for me** lists suggestions for the store's domain with **Track** buttons, or an error for a domain Notra can't analyze.
5. Prompt suggestions from Search Console show under the prompts with **Track** and **Dismiss** once the project has some.

## 3. Shopify

### Start the app

```bash
docker run -d --name notra-shopify-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=notra_shopify -p 5432:5432 postgres:17
cd apps/shopify
cp .env.example .env
echo "ENCRYPTION_KEY=$(openssl rand -base64 32)" >> .env
bun run dev
```

`shopify app dev` asks you to log in, create or link an app and pick a development store. It writes `client_id` into `shopify.app.toml`, runs the migration and opens a tunnel. Press `p` to open the app in the store admin.

Before testing orders, open the app in the Partner Dashboard, go to **API access > Protected customer data access** and select the order fields. Without that, Shopify won't deliver `orders/create`.

Give the dev store data: products from the test data generator, a blog with two articles of different quality (Online Store > Blog posts).

### Without a Notra account

| Test                | How                                                                                                           | Expected                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Product readiness   | Product readiness, **Scan products**                                                                          | Scores, "Fix these first" table, title links open the product in the admin                                                                             |
| Blog readiness      | Blog readiness, **Scan blog**                                                                                 | Same for articles                                                                                                                                      |
| Crawl check         | AI crawlability, **Run check**                                                                                | On a password-protected dev store: a "password protected" banner, every live request shows "Password page" and "Store is public" fails. That's correct |
| llms.txt catalog    | Log in through the storefront password page, open the link under Settings > llms.txt (`/apps/notra/llms.txt`) | Collections, published products (linking to `/apps/notra/products/{handle}.md`), articles, pages and policies. No gift cards                           |
| Product Markdown    | Open one product link                                                                                         | Price, brand, category and description. A draft product's link returns 404                                                                             |
| Organization schema | Theme editor > App embeds > Notra, turn on "Add Organization and WebSite schema", view source                 | Organization and WebSite JSON-LD in `<head>`. The setting is off by default because most themes output their own                                       |

Development stores keep their storefront password, so the crawl check and anonymous `curl` requests always hit the password page there. To test crawling against a public storefront, install the app on a live test store, or run the core smoke script against a public Shopify store.

Shopify serves its own `/llms.txt`, `/llms-full.txt` and `/agents.md` on every store, and URL redirects don't override them, so Notra's catalog lives at `/apps/notra/llms.txt`.

If the app frame in the admin shows a broken page after `shopify app dev` creates a new tunnel, Chrome cached a failed DNS lookup for it. Start `cloudflared tunnel --url http://localhost:8765` yourself, wait until the hostname resolves, and pass it with `--tunnel-url https://<host>:8765`.

The Settings page uses Polaris web components (`s-password-field`, `s-select`) inside plain forms. Check that the API key and project choice are actually submitted: a successful connect shows "Connected. Now pick the project for this store."

### AI revenue

1. Enable the Bogus Gateway (Settings > Payments).
2. In a private window, unlock the storefront, open a product with `?utm_source=chatgpt.com`, check out with card number `1`.
3. Place a control order without the parameter.
4. AI revenue page: the ChatGPT order appears once the webhook arrives. **Import last 60 days** should find the same order through the customer journey without creating a duplicate.

Check the rows with `bunx prisma studio` in `apps/shopify`.

### With a Notra account

1. Settings: connect the key, pick or create a project.
2. Choosing **Create a new project** saves an analytics-only project for the primary domain within a few seconds, and works on a workspace without a paid plan. Choosing an existing project adds the `myshopify.com` domain and the primary domain to its tracked domains.
3. Theme editor > App embeds > Notra: turn it on. The storefront source should contain the `notra.js` tag. The Settings button "Open theme editor" should deep link there.
4. Browse the storefront from a link on `chatgpt.com` or with a `?utm_source=chatgpt.com` URL. A referral should show up in Notra.
5. Crawler tracking on Shopify only covers the app proxy URLs. Shopify answers a spoofed GPTBot user agent from a non-OpenAI IP with 403 before the request reaches the app, so test with a referrer instead:

```bash
curl -s -A "Mozilla/5.0 (Macintosh) Chrome/142.0.0.0 Safari/537.36" -e "https://chatgpt.com/" https://STORE/apps/notra/llms.txt | head
```

The app proxy forwards the visitor's `User-Agent`, `Referer` and `Accept` headers and puts the client IP first in `X-Forwarded-For`. It replaces `Accept-Language` with the store locale. Notra counts any fetch of `llms.txt` or a `.md` file as a Markdown-fetching agent.

6. Overview: the AI traffic card should load. There is no AI visibility section and no AI visibility page in the navigation.
7. Agent requests to `llms.txt` and product Markdown on the app proxy get `?ntr=` links and `Cache-Control: private, no-store`, like on WooCommerce.

### Webhooks and uninstall

```bash
shopify app webhook trigger --topic shop/redact --address http://localhost:<port>/webhooks/compliance
shopify app webhook trigger --topic customers/redact --address http://localhost:<port>/webhooks/compliance
```

- `shop/redact` deletes every row for the shop (sessions, Shop, attributions, reports).
- `customers/redact` and `customers/data_request` return 200 and change nothing, because the app stores no customer data.
- Uninstalling the app from the store deletes the sessions and the stored Notra key and token.

## 4. Before calling it done

- [ ] Core smoke test against a blocking and a non-blocking site
- [ ] WooCommerce: llms.txt, product Markdown, all scans, AI revenue with a UTM order
- [ ] WooCommerce: connect, start tracking, GPTBot and ChatGPT referral appear in Notra, plain browser request doesn't
- [ ] WooCommerce: no PHP warnings with `WP_DEBUG` on, on PHP 7.4 and 8.3
- [ ] Shopify: forms submit, scans run, `/apps/notra/llms.txt` lists products, theme embed outputs notra.js
- [ ] Shopify: order from a UTM link attributed by webhook and backfill without duplicates
- [ ] Shopify: a request to the app proxy shows up in Notra with the visitor's user agent
- [ ] Shopify: compliance webhooks and uninstall clean up the database
- [ ] DPA check run for wherever the Shopify app is hosted and for Shopify as an integration
