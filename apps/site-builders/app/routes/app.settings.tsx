import { Effect, Schema } from "effect";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, useActionData, useLoaderData, useNavigation } from "react-router";
import { Banner, Button, ButtonLink, Field, Page, Section, Select } from "../components/ui";
import { NOTRA_APP_URL } from "../constants/notra-env.server";
import { WEBFLOW_DESIGNER_URL } from "../constants/webflow";
import { InvalidForm } from "../errors";
import { useAppLink } from "../hooks/use-app-link";
import { runApp } from "../runtime.server";
import { SettingsIntent } from "../schemas/forms";
import { requireSite } from "../services/auth.server";
import {
  disconnectNotra,
  reinstallTracker,
  saveApiKey,
  selectProject,
  uninstallTracker,
  workspaceForSite,
} from "../services/sites.server";
import { publishSite } from "../services/tracker.server";
import type { SiteRecord } from "../types/site";
import { errorMessage } from "../utils/error-message";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site, platform } = await requireSite(request);
  const { projects, projectsError } = await runApp(
    workspaceForSite(site).pipe(
      Effect.flatMap((workspace) => workspace.geo("listProjects")),
      Effect.map((result) => ({
        projects: result.projects.map(({ id, name }) => ({ id, name })),
        projectsError: null,
      })),
      Effect.catchTag("NotConnected", () => Effect.succeed({ projects: [], projectsError: null })),
      Effect.catch((error) => Effect.succeed({ projects: [], projectsError: errorMessage(error) })),
    ),
  );
  return {
    platform,
    dashboardUrl: NOTRA_APP_URL,
    designerUrl: `${WEBFLOW_DESIGNER_URL}/${site.adminHandle ?? ""}`,
    connected: Boolean(site.notraApiKey),
    organizationName: site.organizationName,
    projectId: site.projectId,
    trackerVersion: site.trackerVersion,
    baseUrl: site.baseUrl,
    projects,
    projectsError,
  };
};

const handleIntent = Effect.fn("Settings.handleIntent")(function* (site: SiteRecord, form: FormData) {
  const intent = yield* Schema.decodeUnknownEffect(SettingsIntent)(Object.fromEntries(form)).pipe(
    Effect.mapError(() => new InvalidForm({ message: "Fill in the form and try again." })),
  );
  const publishNote = site.platform === "webflow" ? " Publish your site so the change goes live." : "";
  switch (intent.intent) {
    case "save-key": {
      const { trackerRemoved } = yield* saveApiKey(site, intent.apiKey.trim(), intent.organizationId?.trim() || null);
      return trackerRemoved
        ? "Connected. Now pick the project for this site."
        : "Connected, but the old notra.js couldn't be removed. Pick a project to replace it.";
    }
    case "select-project": {
      const result = yield* selectProject(site, intent.projectId === "new" ? null : intent.projectId);
      const note =
        result.domains?.reason === "missing-settings"
          ? " Finish the project setup in Notra so your domains can be added."
          : "";
      return `Tracking ${result.project.name} and installed notra.js.${publishNote}${note}`;
    }
    case "install-tracker": {
      yield* reinstallTracker(site);
      return `notra.js is installed.${publishNote}`;
    }
    case "remove-tracker": {
      yield* uninstallTracker(site);
      return `notra.js is removed.${publishNote}`;
    }
    case "publish": {
      yield* publishSite(site);
      return "Webflow is publishing your site. It's live in a minute.";
    }
    case "disconnect": {
      const { trackerRemoved } = yield* disconnectNotra(site);
      return trackerRemoved
        ? `Disconnected from Notra and removed notra.js.${publishNote}`
        : `Disconnected from Notra, but notra.js couldn't be removed from the site.`;
    }
  }
});

export const action = async ({ request }: ActionFunctionArgs) => {
  const { site } = await requireSite(request);
  const form = await request.formData();
  return runApp(
    handleIntent(site, form).pipe(
      Effect.map((notice) => ({ notice, error: null })),
      Effect.catch((error) => Effect.succeed({ notice: null, error: errorMessage(error) })),
    ),
  );
};

export default function Settings() {
  const data = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const navigation = useNavigation();
  const appLink = useAppLink();
  const pending = (intent: string) => navigation.state !== "idle" && navigation.formData?.get("intent") === intent;
  const isWebflow = data.platform === "webflow";

  return (
    <Page title="Settings">
      {result?.error ? <Banner tone="critical">{result.error}</Banner> : null}
      {result?.notice ? <Banner tone="success">{result.notice}</Banner> : null}

      <Section title="Notra account">
        {data.projectsError ? <Banner tone="critical">{data.projectsError}</Banner> : null}
        {data.connected ? (
          <>
            <p>{`Connected to the ${data.organizationName ?? "Notra"} workspace.`}</p>
            <Form method="post" className="stack">
              <input type="hidden" name="intent" value="select-project" />
              <Select
                label="Project for this site"
                name="projectId"
                defaultValue={data.projectId ?? data.projects[0]?.id ?? "new"}
                options={[
                  ...data.projects.map((project) => ({ value: project.id, label: project.name })),
                  { value: "new", label: "Create a new project for this site" },
                ]}
              />
              <div className="row">
                <Button type="submit" variant="primary" loading={pending("select-project")}>
                  {data.projectId ? "Switch project" : "Start tracking"}
                </Button>
              </div>
            </Form>
            <Form method="post">
              <input type="hidden" name="intent" value="disconnect" />
              <Button type="submit" tone="critical" variant="tertiary" loading={pending("disconnect")}>
                Disconnect
              </Button>
            </Form>
          </>
        ) : (
          <Form method="post" className="stack">
            <input type="hidden" name="intent" value="save-key" />
            <p>
              Paste a Notra API key with read and write access. Create one under API Keys in the{" "}
              <a href={data.dashboardUrl} target="_blank" rel="noreferrer">
                Notra dashboard
              </a>
              .
            </p>
            <Field label="API key" name="apiKey" type="password" placeholder="ntra_..." required />
            <Field
              label="Workspace ID or slug"
              name="organizationId"
              hint="Only needed when the key belongs to more than one workspace."
            />
            <div className="row">
              <Button type="submit" variant="primary" loading={pending("save-key")}>
                Connect
              </Button>
            </div>
          </Form>
        )}
      </Section>

      <Section
        title="Analytics script"
        description={
          isWebflow
            ? "notra.js counts visits from ChatGPT, Perplexity and other assistants. Notra adds it to your site's head through Webflow custom code. It goes live the next time you publish."
            : "notra.js counts visits from ChatGPT, Perplexity and other assistants. Notra adds it to your site's head as an embedded script. It runs on your published site, not in the editor preview."
        }
      >
        {data.trackerVersion ? (
          <Banner tone="success">notra.js is installed.</Banner>
        ) : (
          <Banner tone="neutral">
            {data.projectId ? "notra.js isn't installed." : "Pick a project first. Notra installs notra.js for it."}
          </Banner>
        )}
        <div className="row">
          <Form method="post">
            <input type="hidden" name="intent" value="install-tracker" />
            <Button type="submit" disabled={!data.projectId} loading={pending("install-tracker")}>
              {data.trackerVersion ? "Install again" : "Install notra.js"}
            </Button>
          </Form>
          {data.trackerVersion ? (
            <Form method="post">
              <input type="hidden" name="intent" value="remove-tracker" />
              <Button type="submit" variant="tertiary" tone="critical" loading={pending("remove-tracker")}>
                Remove
              </Button>
            </Form>
          ) : null}
          {isWebflow ? (
            <Form method="post">
              <input type="hidden" name="intent" value="publish" />
              <Button type="submit" variant="tertiary" loading={pending("publish")}>
                Publish site
              </Button>
            </Form>
          ) : null}
        </div>
        {isWebflow ? (
          <p className="muted">Publishing pushes every staged change in Webflow live, not only notra.js.</p>
        ) : null}
      </Section>

      <Section title="llms.txt">
        {isWebflow ? (
          <>
            <p>
              Notra builds an llms.txt from your pages, CMS posts and products. Upload it in Webflow under Site
              settings, SEO, llms.txt, then publish. Download it again after you add content.
            </p>
            <div className="row">
              <ButtonLink to={appLink("/app/llms.txt")} external>
                Download llms.txt
              </ButtonLink>
              <ButtonLink to={data.designerUrl} variant="tertiary" external>
                Open Webflow
              </ButtonLink>
            </div>
          </>
        ) : (
          <p>
            Wix creates and updates llms.txt for premium sites with a connected domain. Find it in your dashboard under
            SEO and GEO, llms.txt. The crawlability check tells you whether it's live.
          </p>
        )}
      </Section>
    </Page>
  );
}
