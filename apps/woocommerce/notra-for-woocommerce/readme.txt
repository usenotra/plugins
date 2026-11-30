=== Notra for WooCommerce ===
Contributors: notra
Tags: ai, geo, llms.txt, chatgpt, analytics
Requires at least: 6.2
Tested up to: 6.9
Requires PHP: 7.4
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

See whether ChatGPT, Claude, Gemini and Perplexity can read your store, and measure the traffic and revenue they send you.

== Description ==

Notra for WooCommerce shows how AI assistants find, read and recommend your store.

Free, without an account:

* **AI crawlability check.** Reads your robots.txt for GPTBot, ClaudeBot, PerplexityBot and other AI crawlers, requests your store with their user agents, and checks your sitemap, llms.txt, noindex tags, Product schema and server rendering.
* **Product readiness.** Scores products on what AI shopping answers need: description, specs, alt text, brand, category, price and GTIN.
* **Blog readiness.** Scores posts on what gets cited: a direct answer, question headings, lists, product links, sources and a named author.
* **llms.txt.** Publishes /llms.txt with your categories, products, posts and pages, plus a Markdown version of every product.
* **AI revenue.** Uses WooCommerce order attribution to show orders and revenue from ChatGPT, Perplexity, Claude, Gemini, Copilot and others.

With a Notra account:

* **AI traffic.** Logs AI crawler and assistant requests from your server, including Store API reads, and counts visits from AI assistants with notra.js. Links in llms.txt and product Markdown served to an assistant carry a journey id, so a shopper who clicks the link in the assistant's answer joins the assistant's journey in Notra.
* **AI visibility.** Choose the questions Notra asks ChatGPT, Gemini, Claude and other assistants, track competitors and run scans from WooCommerce. Shows which answers mention your store, link to it and rank it, by prompt and by assistant.

== External services ==

When you connect a Notra account, this plugin talks to Notra (https://www.usenotra.com):

* api.usenotra.com, to list projects, issue a tracking token and read your reports. Sent with your API key.
* ingest.usenotra.com, for each storefront page request: URL, method, status, user agent, referrer, accept headers, whether the browser sent client hints and fetch metadata (HTTPS stores only), the visitor's country when Cloudflare provides it, and IP address. Notra classifies the request and drops ordinary human visits without storing them. IP addresses are never stored.
* static.usenotra.com serves notra.js, which counts page views without cookies.

Terms: https://www.usenotra.com/terms. Privacy: https://www.usenotra.com/privacy.

The crawlability check sends requests from your own server to your own store only.

== Changelog ==

= 0.1.0 =
* First release.
