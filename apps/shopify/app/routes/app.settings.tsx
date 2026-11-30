import { boundary } from "@shopify/shopify-app-react-router/server";
import { Effect, Schema } from "effect";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Form, useActionData, useLoaderData, useNavigation } from "react-router";
import { LLMS_TXT_PATH, NOTRA_APP_URL } from "../constants/notra";
import { InvalidForm } from "../errors";
import { runApp, runWithAdmin } from "../runtime.server";
import { SettingsIntent } from "../schemas/forms";
import {
  disconnectNotra,
  getShop,
  publishLlmsTxt,
  saveApiKey,
  selectProject,
  unpublishLlmsTxt,
  workspaceForShop,
} from "../services/shop.server";
import { authenticate } from "../shopify.server";
import { errorMessage } from "../utils/error-message";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const { record, projects } = await runApp(
    Effect.all({
      record: getShop(session.shop),
      projects: workspaceForShop(session.shop).pipe(
        Effect.flatMap(({ workspace }) => workspace.listProjects),
        Effect.map((result) => result.projects),
        Effect.orElseSucceed(() => []),
      ),
    }),
  );

  return {
    shop: session.shop,
    apiKeyEnv: process.env.SHOPIFY_API_KEY ?? "",
    connected: Boolean(record?.notraApiKey),
    organizationName: record?.organizationName ?? null,
    projectId: record?.projectId ?? null,
    webAnalytics: Boolean(record?.webKey),
    llmsPublished: Boolean(record?.llmsRedirectId),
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
      return `Tracking ${result.project.name}.${note}`;
    }
    case "disconnect": {
      yield* disconnectNotra(shop);
      return "Disconnected from Notra.";
    }
    case "publish-llms": {
      yield* publishLlmsTxt(shop);
      return "llms.txt is live.";
    }
    case "unpublish-llms": {
      yield* unpublishLlmsTxt(shop);
      return "llms.txt is no longer published.";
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
  const busy = navigation.state !== "idle";
  const themeEditorUrl = `https://${data.shop}/admin/themes/current/editor?context=apps&activateAppId=${data.apiKeyEnv}/notra-tracker`;

  return (
    <s-page heading="Settings">
      {result?.error ? <s-banner tone="critical">{result.error}</s-banner> : null}
      {result?.notice ? <s-banner tone="success">{result.notice}</s-banner> : null}

      <s-section heading="Notra account">
        {data.connected ? (
          <s-stack direction="block" gap="base">
            <s-paragraph>{`Connected to the ${data.organizationName ?? "Notra"} workspace.`}</s-paragraph>
            <Form method="post">
              <input type="hidden" name="intent" value="select-project" />
              <s-stack direction="block" gap="base">
                <s-select label="Project for this store" name="projectId" value={data.projectId ?? "new"}>
                  {data.projects.map((project) => (
                    <s-option key={project.id} value={project.id}>
                      {project.name}
                    </s-option>
                  ))}
                  <s-option value="new">Create a new project for this store</s-option>
                </s-select>
                <s-button type="submit" variant="primary" loading={busy}>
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
        ) : (
          <Form method="post">
            <input type="hidden" name="intent" value="save-key" />
            <s-stack direction="block" gap="base">
              <s-paragraph>
                Paste a Notra API key with read and write access. Create one under API Keys in the{" "}
                <s-link href={NOTRA_APP_URL} target="_blank">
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
              <s-button type="submit" variant="primary" loading={busy}>
                Connect
              </s-button>
            </s-stack>
          </Form>
        )}
      </s-section>

      <s-section heading="Analytics script">
        <s-paragraph>
          {data.webAnalytics
            ? "Turn on the Notra app embed in your theme to count visits from ChatGPT, Perplexity and other assistants."
            : "Connect a project first. The app embed then loads notra.js with your project's public key."}
        </s-paragraph>
        <s-button href={themeEditorUrl} target="_top" disabled={!data.webAnalytics}>
          Open theme editor
        </s-button>
      </s-section>

      <s-section heading="llms.txt">
        <s-paragraph>
          {data.llmsPublished
            ? `Live at https://${data.primaryHost ?? data.shop}${LLMS_TXT_PATH}. It lists your collections, products, articles and policies, and links to a Markdown version of every product.`
            : "Publish an llms.txt that points AI agents to your collections, products, guides and policies. Notra keeps it in sync with your catalog."}
        </s-paragraph>
        <Form method="post">
          <input type="hidden" name="intent" value={data.llmsPublished ? "unpublish-llms" : "publish-llms"} />
          <s-button type="submit" loading={busy} variant={data.llmsPublished ? "secondary" : "primary"}>
            {data.llmsPublished ? "Unpublish" : "Publish llms.txt"}
          </s-button>
        </Form>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
