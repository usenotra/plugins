import { NOTRA_DASHBOARD_URL } from "@notra-plugins/core/notra";
import { type FormEvent, useState } from "react";
import { useAppAction } from "../../hooks/use-app-action";
import { Account } from "../../services/account";
import { Effect } from "effect";

interface ConnectFormProps {
  readonly description: string;
  readonly onConnected: () => void;
}

export function ConnectForm({ description, onConnected }: ConnectFormProps) {
  const [apiKey, setApiKey] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const { busy, run } = useAppAction();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await run(
      Effect.gen(function* () {
        const account = yield* Account;
        return yield* account.connect(apiKey, organizationId || null);
      }),
    );
    if (result.ok) {
      onConnected();
    }
  };

  return (
    <main className="framer-hide-scrollbar setup">
      <div className="intro">
        <img alt="" className="logo" height={40} src="/icon.svg" width={40} />
        <div className="content">
          <h2>Notra</h2>
          <p>{description}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <label className="stacked-field" htmlFor="apiKey">
          <span>API key</span>
          <input
            autoComplete="off"
            id="apiKey"
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="ntra_…"
            type="password"
            value={apiKey}
          />
        </label>
        <label className="stacked-field" htmlFor="organizationId">
          <span>Workspace ID or slug</span>
          <input
            autoComplete="off"
            id="organizationId"
            onChange={(event) => setOrganizationId(event.target.value)}
            placeholder="Optional"
            type="text"
            value={organizationId}
          />
        </label>
        <p className="hint">
          Create a key with read and write access under API Keys in the{" "}
          <a href={NOTRA_DASHBOARD_URL} rel="noopener noreferrer" target="_blank">
            Notra dashboard
          </a>
          . The workspace is only needed when the key belongs to more than one. Your key is stored only in this browser
          until you disconnect, and isn't shared with collaborators.
        </p>
        <button disabled={!apiKey.trim() || busy} type="submit">
          {busy ? <div className="framer-spinner" /> : "Connect"}
        </button>
      </form>
    </main>
  );
}
