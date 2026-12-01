import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { runApp } from "../runtime.server";
import { siteForWixInstance } from "../services/auth.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const instance = new URL(request.url).searchParams.get("instance");
  if (!instance) {
    throw redirect("/?expired=1");
  }
  const site = await runApp(siteForWixInstance(instance, true)).catch((error: unknown) => {
    console.error(error);
    return null;
  });
  if (!site) {
    throw redirect("/?expired=1");
  }
  return redirect(`/app?instance=${encodeURIComponent(instance)}`);
};
