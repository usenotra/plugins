import { Option, Schema } from "effect";
import type { ActionFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { SwitchSiteIntent } from "../schemas/forms";
import { rememberSites, sessionSiteIds } from "../services/auth.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const form = Schema.decodeUnknownOption(SwitchSiteIntent)(Object.fromEntries(await request.formData()));
  const allowed = await sessionSiteIds(request);
  if (Option.isNone(form) || !allowed.includes(form.value.siteId)) {
    throw redirect("/app");
  }
  return redirect(`/app?site=${encodeURIComponent(form.value.siteId)}`, {
    headers: { "Set-Cookie": await rememberSites(request, [], form.value.siteId) },
  });
};
