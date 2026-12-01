# Notra for Webflow and Wix

One server app for both site builders. Merchants install it from the Webflow Marketplace or the Wix App Market and get the same pages:

- **Overview**: readiness scores, AI crawler requests, visits from assistants and AI visibility for the last 30 days.
- **AI visibility**: prompts, suggestions, competitors and scans, the same as the Shopify app.
- **AI crawlability**: the crawl check from `packages/core` against the published site.
- **Blog readiness**: Webflow CMS collections with a rich text field, or Wix Blog posts (Ricos rich content turned into HTML first).
- **Product readiness**: Webflow Ecommerce products or Wix Stores products (catalog V1 and V3).
- **Settings**: Notra API key, project, notra.js and llms.txt.

|                  | Webflow                                                                                                                               | Wix                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| App type         | Data Client with OAuth, our own UI at `APP_URL`                                                                                       | Self-hosted app, our UI in a dashboard page iframe      |
| Who is signed in | Cookie session listing the sites the OAuth grant covers                                                                               | Signed `instance` query parameter, kept on every link   |
| API access       | OAuth access token, stored encrypted per site                                                                                         | Client credentials per app instance, cached for 4 hours |
| notra.js         | Registered hosted script (pinned build with SRI) applied to the site head with `data-key` and `data-api`; live after the next publish | Embedded script extension with dynamic parameters       |
| llms.txt         | Built from pages, CMS posts and products; the merchant downloads it and uploads it in Site settings > SEO                             | Wix generates its own on premium sites                  |
| Uninstall        | No webhook, the grant is revoked by Webflow                                                                                           | `AppRemoved` webhook deletes the site                   |

Revenue from AI assistants isn't here: neither platform gives apps the referrer or landing page of an order.

## Set up the apps

### Webflow

1. In a Webflow workspace open **Apps & Integrations > Develop > Create an app** and turn on **Data Client**.
2. Redirect URI: `${APP_URL}/webflow/callback`. Install URL: `${APP_URL}/webflow/install`.
3. Scopes: `authorized_user:read`, `sites:read`, `sites:write`, `pages:read`, `cms:read`, `ecommerce:read`, `custom_code:read`, `custom_code:write`.
4. Copy the client ID and secret into `WEBFLOW_CLIENT_ID` and `WEBFLOW_CLIENT_SECRET`.

### Wix

1. In the [Wix app dashboard](https://manage.wix.com/account/custom-apps) create an app.
2. **Extensions > Dashboard page**, iframe URL `${APP_URL}/wix`.
3. **Extensions > Embedded script**, type Analytics, placement Head, code from [`wix/embedded-script.html`](wix/embedded-script.html). The app fills in `scriptFile`, `digest`, `webKey` and `ingestHost`, so a new notra.js build needs no change in Wix. Wix escapes `/` in parameter values (`\/` in attributes, `&#x2F;` in scripts), so no value may contain one: the template rebuilds the script URL, the collect URL and the integrity hash (sent as base64url) in JavaScript.
4. **Permissions**: Manage Embedded Scripts, Read Site, Business and Email Details, Read Stores Catalog (and Read v3 catalog), Read Blog.
5. **Webhooks**: App Removed, URL `${APP_URL}/wix/webhooks`.
6. Copy the app ID, app secret and webhook public key into `WIX_APP_ID`, `WIX_APP_SECRET` and `WIX_PUBLIC_KEY`.

## Development

```bash
cp .env.example .env
bun run setup
bun run dev
```

`DATABASE_URL` is a Postgres database, `ENCRYPTION_KEY` 32 random bytes in base64 (`openssl rand -base64 32`) and `SESSION_SECRET` a random string of at least 32 characters (the app refuses to start otherwise). `APP_URL` is the public HTTPS origin, for example a `cloudflared tunnel --url http://localhost:3000` URL, because both platforms call back to it. `NOTRA_API_URL`, `NOTRA_INGEST_URL` and `NOTRA_DASHBOARD_URL` are optional origins for a local Notra; leave them empty for production.
