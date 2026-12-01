import type { LoaderFunctionArgs } from "react-router";
import { runApp } from "../runtime.server";
import { requireSite } from "../services/auth.server";
import { siteLlmsTxt } from "../services/llms.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { site } = await requireSite(request);
  const body = await runApp(siteLlmsTxt(site));
  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="llms.txt"',
      "Cache-Control": "private, no-store",
    },
  });
};
