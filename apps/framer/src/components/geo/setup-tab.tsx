import { framer, useIsAllowedTo } from "framer-plugin";
import { Effect } from "effect";
import { useState } from "react";
import { GEO_SETUP_METHODS } from "../../constants/plugin";
import { useAppAction } from "../../hooks/use-app-action";
import { useAppQuery } from "../../hooks/use-app-query";
import { Geo } from "../../services/geo";
import type { ConnectProjectResult } from "../../types/geo";
import type { GeoConfig } from "../../types/storage";

interface SetupTabProps {
  readonly config: GeoConfig | null;
  readonly hosts: readonly string[];
  readonly organizationName: string | null;
  readonly onChanged: () => void;
}

const loadProjects = Effect.gen(function* () {
  const geo = yield* Geo;
  return yield* geo.listProjects;
});

function connectedNotice(result: ConnectProjectResult) {
  if (result.domains?.reason === "missing-settings") {
    return `Tracking ${result.projectName}. Finish the project setup in Notra so your domain can be added.`;
  }
  return `Tracking ${result.projectName}. Publish your site to start counting AI visits.`;
}

export function SetupTab({ config, hosts, organizationName, onChanged }: SetupTabProps) {
  const projects = useAppQuery(loadProjects);
  const [projectId, setProjectId] = useState(config?.projectId ?? "");
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const { busy, run } = useAppAction();
  const allowed = useIsAllowedTo(...GEO_SETUP_METHODS);

  const connect = async () => {
    const result = await run(
      Effect.gen(function* () {
        const geo = yield* Geo;
        return yield* geo.connectProject(projectId);
      }),
    );
    if (result.ok) {
      framer.notify(connectedNotice(result.value), { variant: "success" });
      onChanged();
    }
  };

  const disconnect = async () => {
    const result = await run(
      Effect.gen(function* () {
        const geo = yield* Geo;
        yield* geo.disconnect;
      }),
    );
    setConfirmingDisconnect(false);
    if (result.ok) {
      framer.notify("Disconnected from Notra and removed the tracker.", { variant: "info" });
      onChanged();
    }
  };

  return (
    <>
      <section className="panel">
        <h3>Notra project</h3>
        <p className="hint">{`Connected to the ${organizationName ?? "Notra"} workspace.`}</p>
        <label className="stacked-field" htmlFor="project">
          <span>Project for this site</span>
          <select
            disabled={projects.state.status !== "success" || busy}
            id="project"
            onChange={(event) => setProjectId(event.target.value)}
            value={projectId}
          >
            <option disabled value="">
              Choose a project…
            </option>
            {projects.state.status === "success"
              ? projects.state.data.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))
              : null}
            {projects.state.status !== "success" && config ? (
              <option value={config.projectId}>{config.projectName}</option>
            ) : null}
            <option value={Geo.NEW_PROJECT}>Create a new project</option>
          </select>
        </label>
        {projects.state.status === "error" ? <p className="error">{projects.state.message}</p> : null}
        <button
          className="framer-button-primary"
          disabled={busy || !allowed || !projectId}
          onClick={connect}
          title={allowed ? undefined : "Insufficient permissions"}
          type="button"
        >
          {busy ? <div className="framer-spinner" /> : config ? "Update tracking" : "Start tracking"}
        </button>
      </section>

      <section className="panel">
        <h3>Tracking</h3>
        <p className="hint">
          {config
            ? `notra.js is in your site's head and reports to ${config.projectName}. It counts visits from ChatGPT, Perplexity, Claude and other assistants, without cookies.`
            : "Starting tracking adds notra.js to your site's custom code. It loads after publishing."}
        </p>
        <p className="hint">
          {hosts.length > 0
            ? `Tracked domains: ${hosts.join(", ")}`
            : "Publish your site once so Notra can add its domain to the project."}
        </p>
      </section>

      {confirmingDisconnect ? (
        <section className="panel confirm">
          <p className="hint">
            {config
              ? "Disconnecting removes notra.js from your site's custom code, so Notra stops counting visits after your next publish. It also signs you out of Notra in this browser."
              : "Disconnecting signs you out of Notra in this browser."}
          </p>
          <div className="confirm-actions">
            <button disabled={busy} onClick={() => setConfirmingDisconnect(false)} type="button">
              Cancel
            </button>
            <button className="danger" disabled={busy} onClick={disconnect} type="button">
              {busy ? <div className="framer-spinner" /> : "Disconnect"}
            </button>
          </div>
        </section>
      ) : (
        <>
          <p className="hint">Your Notra API key is stored only in this browser until you disconnect.</p>
          <button className="danger" disabled={busy} onClick={() => setConfirmingDisconnect(true)} type="button">
            Disconnect Notra
          </button>
        </>
      )}
    </>
  );
}
