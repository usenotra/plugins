import { boundary } from "@shopify/shopify-app-react-router/server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { Effect, Schema } from "effect";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Form, useActionData, useLoaderData, useNavigation, useRevalidator, useSearchParams } from "react-router";
import { LLMS_TXT_PROXY_PATH, NOTRA_OAUTH_START_PATH } from "../constants/notra";
import { NOTRA_APP_URL } from "../constants/notra-env.server";
import { InvalidForm } from "../errors";
import { runApp, runWithAdmin } from "../runtime.server";
import { SettingsIntent } from "../schemas/forms";
import { disconnectNotra, getShop, saveApiKey, selectProject, workspaceForShop } from "../services/shop.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";
import { asSentence } from "../utils/format";
import { themeEditorUrl } from "../utils/theme-editor";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const { record, projects } = await runApp(
    Effect.gen(function* () {
      const projects = yield* workspaceForShop(session.shop).pipe(
        Effect.flatMap(({ workspace }) => workspace.geo("listProjects")),
        Effect.map((result) => result.projects),
        Effect.orElseSucceed(() => []),
      );
      return { projects, record: yield* getShop(session.shop) };
    }),
  );

  return {
    shop: session.shop,
    apiKeyEnv: process.env.SHOPIFY_API_KEY ?? "",
    dashboardUrl: NOTRA_APP_URL,
    connected: Boolean(record?.notraApiKey || record?.notraRefreshToken),
    connectedWithOAuth: Boolean(record?.notraRefreshToken),
    organizationName: record?.organizationName ?? null,
    projectId: record?.projectId ?? null,
    webAnalytics: Boolean(record?.webKey),
    primaryHost: record?.primaryHost ?? null,
    projects,
  };
};

const handleIntent = Effect.fn("Settings.handleIntent")(function* (shop: string, form: FormData) {
  const intent = yield* Schema.decodeUnknownEffect(SettingsIntent)(Object.fromEntries(form)).pipe(
    Effect.mapError(() => new InvalidForm({ message: "Fill in the form and try again." })),
  );
  switch (intent.intent) {
    case "save-key": {
      yield* saveApiKey(shop, intent.apiKey.trim(), intent.organizationId?.trim() || null);
      return "Connected. Now pick the project for this store.";
    }
    case "select-project": {
      const result = yield* selectProject(shop, intent.projectId === "new" ? null : intent.projectId);
      const note =
        result.domains.reason === "missing-settings"
          ? " Finish the project setup in Notra so your store domains can be added."
          : "";
      return `${asSentence(`Tracking ${result.project.name}`)}${note}`;
    }
    case "disconnect": {
      yield* disconnectNotra(shop);
      return "Disconnected from Notra.";
    }
  }
});

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  return runWithAdmin(
    admin,
    handleIntent(session.shop, form).pipe(
      Effect.map((notice) => ({ notice, error: null })),
      Effect.catch((error) => Effect.succeed({ notice: null, error: errorMessage(error) })),
    ),
  );
};

export default function Settings() {
  const data = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const shopify = useAppBridge();
  const [searchParams, setSearchParams] = useSearchParams();
  const useApiKey = searchParams.get("method") === "api-key";
  const busy = navigation.state !== "idle" || revalidator.state !== "idle";
  const switchMethod = (method: "api-key" | null) =>
    setSearchParams((params) => {
      if (method) {
        params.set("method", method);
      } else {
        params.delete("method");
      }
      return params;
    });
  const connectWithNotra = async () => {
    const tab = window.open("", "_blank");
    if (!tab) {
      return;
    }
    tab.opener = null;
    const url = new URL(NOTRA_OAUTH_START_PATH, window.location.origin);
    url.searchParams.set("id_token", await shopify.idToken());
    tab.location.href = url.toString();
  };
  const catalogUrl = `https://${data.primaryHost ?? data.shop}${LLMS_TXT_PROXY_PATH}`;
  const editorUrl = themeEditorUrl(data.shop, data.apiKeyEnv);

  return (
    <s-page heading="Settings">
      {result?.error ? <s-banner tone="critical">{result.error}</s-banner> : null}
      {result?.notice ? <s-banner tone="success">{result.notice}</s-banner> : null}

      <s-section heading="Notra account">
        {data.connected ? (
          <s-stack direction="block" gap="base">
            <s-paragraph>
              {`Connected to the ${data.organizationName ?? "Notra"} workspace ${data.connectedWithOAuth ? "with your Notra login" : "with an API key"}.`}
            </s-paragraph>
            <Form method="post">
              <input type="hidden" name="intent" value="select-project" />
              <s-stack direction="block" gap="base">
                <s-select
                  label="Project for this store"
                  name="projectId"
                  value={data.projectId ?? data.projects[0]?.id ?? "new"}
                >
                  {data.projects.map((project) => (
                    <s-option key={project.id} value={project.id}>
                      {project.name}
                    </s-option>
                  ))}
                  <s-option value="new">Create a new project for this store</s-option>
                </s-select>
                <s-button type="submit" variant="primary" {...(busy ? { loading: true } : {})}>
                  {data.projectId ? "Switch project" : "Start tracking"}
                </s-button>
              </s-stack>
            </Form>
            <Form method="post">
              <input type="hidden" name="intent" value="disconnect" />
              <s-button type="submit" tone="critical" variant="tertiary">
                Disconnect
              </s-button>
            </Form>
          </s-stack>
        ) : useApiKey ? (
          <s-stack direction="block" gap="base">
            <Form method="post">
              <input type="hidden" name="intent" value="save-key" />
              <s-stack direction="block" gap="base">
                <s-paragraph>
                  Paste a Notra API key with read and write access. Create one under API Keys in the{" "}
                  <s-link href={data.dashboardUrl} target="_blank">
                    Notra dashboard
                  </s-link>
                  .
                </s-paragraph>
                <s-password-field label="API key" name="apiKey" placeholder="ntra_..." required />
                <s-text-field
                  label="Workspace ID or slug"
                  name="organizationId"
                  details="Only needed when the key belongs to more than one workspace."
                />
                <s-button type="submit" variant="primary" {...(busy ? { loading: true } : {})}>
                  Connect
                </s-button>
              </s-stack>
            </Form>
            <s-button variant="tertiary" onClick={() => switchMethod(null)}>
              Connect with your Notra login instead
            </s-button>
          </s-stack>
        ) : (
          <s-stack direction="block" gap="base">
            <s-paragraph>
              Sign in to Notra in a new tab and choose the workspace for this store. Pick full access so the app can
              create a project and set up tracking.
            </s-paragraph>
            <s-button variant="primary" onClick={connectWithNotra}>
              Connect with Notra
            </s-button>
            <s-paragraph>After you approve access, come back to this page.</s-paragraph>
            <s-stack direction="inline" gap="base">
              <s-button onClick={() => revalidator.revalidate()} {...(busy ? { loading: true } : {})}>
                I've connected
              </s-button>
              <s-button variant="tertiary" onClick={() => switchMethod("api-key")}>
                Use an API key instead
              </s-button>
            </s-stack>
          </s-stack>
        )}
      </s-section>

      <s-section heading="Analytics script">
        <s-paragraph>
          {data.webAnalytics
            ? "Turn on the Notra app embed in your theme to count visits from ChatGPT, Perplexity and other assistants."
            : "Connect a project first. The app embed then loads notra.js with your project's public key."}
        </s-paragraph>
        <s-button href={editorUrl} target="_top" {...(!data.webAnalytics ? { disabled: true } : {})}>
          Open theme editor
        </s-button>
      </s-section>

      <s-section heading="llms.txt">
        <s-paragraph>
          Shopify serves /llms.txt for your store with instructions for shopping agents. Notra adds a Markdown catalog
          of your collections, products, articles and policies, with a Markdown page for every product. Link to it from
          your pages or share it with the assistants you work with.
        </s-paragraph>
        <s-link href={catalogUrl} target="_blank">
          {catalogUrl}
        </s-link>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
