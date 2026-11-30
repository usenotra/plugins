import { NOTRA_DASHBOARD_URL } from "@notra-ecommerce/core/notra";

export const NOTRA_APP_URL = process.env.NOTRA_DASHBOARD_URL || NOTRA_DASHBOARD_URL;
export const NOTRA_INGEST_COLLECT_URL = `${process.env.NOTRA_INGEST_URL || "https://ingest.usenotra.com"}/api/collect`;
