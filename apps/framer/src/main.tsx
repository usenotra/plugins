import "framer-plugin/framer.css";
import "./App.css";

import { framer, type ManagedCollection } from "framer-plugin";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CmsApp } from "./components/cms/cms-app";
import { GeoApp } from "./components/geo/geo-app";
import { syncExistingCollection } from "./programs/sync-existing";
import { runApp } from "./runtime";
import { errorMessage } from "./utils/error-message";

function render(collection: ManagedCollection | null) {
  const root = document.getElementById("root");
  if (!root) {
    throw new Error("Root element not found");
  }
  createRoot(root).render(<StrictMode>{collection ? <CmsApp collection={collection} /> : <GeoApp />}</StrictMode>);
}

async function start() {
  if (framer.mode === "canvas") {
    render(null);
    return;
  }

  const collection = await framer.getActiveManagedCollection();
  if (framer.mode === "syncManagedCollection") {
    try {
      if (await runApp(syncExistingCollection(collection))) {
        framer.closePlugin("Synced with Notra", { variant: "success" });
        return;
      }
    } catch (error) {
      framer.notify(`Sync failed: ${errorMessage(error)}`, { variant: "error" });
    }
  }
  render(collection);
}

await start();
