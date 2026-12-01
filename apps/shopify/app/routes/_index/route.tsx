import type { LoaderFunctionArgs } from "react-router";
import { redirect, Form, useLoaderData } from "react-router";

import { login } from "../../shopify.server";

import styles from "./styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return { showForm: Boolean(login) };
};

export default function App() {
  const { showForm } = useLoaderData<typeof loader>();

  return (
    <div className={styles.index}>
      <div className={styles.content}>
        <h1 className={styles.heading}>Notra for Shopify</h1>
        <p className={styles.text}>
          See how ChatGPT, Claude, Gemini and Perplexity find, read and recommend your store.
        </p>
        {showForm && (
          <Form className={styles.form} method="post" action="/auth/login">
            <label className={styles.label}>
              <span>Shop domain</span>
              <input className={styles.input} type="text" name="shop" />
              <span>For example my-shop-domain.myshopify.com</span>
            </label>
            <button className={styles.button} type="submit">
              Log in
            </button>
          </Form>
        )}
        <ul className={styles.list}>
          <li>
            <strong>Web and AI traffic analytics</strong>See every visit to your store, the ones that come from ChatGPT,
            Perplexity and other AI assistants and the orders they bring in.
          </li>
          <li>
            <strong>AI visibility</strong>Track how often AI answers mention and recommend your store next to your
            competitors.
          </li>
          <li>
            <strong>AI crawlability</strong>Check whether GPTBot, ClaudeBot, PerplexityBot and other AI agents can read
            your store.
          </li>
          <li>
            <strong>Product and blog readiness</strong>Find the products and articles that AI answers can&apos;t quote
            yet.
          </li>
        </ul>
      </div>
    </div>
  );
}
