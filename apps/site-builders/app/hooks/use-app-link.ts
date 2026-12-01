import { useRouteLoaderData } from "react-router";
import { withQuery } from "../utils/urls";

/** Builds a link inside the app that keeps the Wix instance in the URL, so pages opened in the Wix dashboard stay signed in. */
export function useAppLink() {
  const data = useRouteLoaderData<{ linkQuery: string }>("routes/app");
  const query = data?.linkQuery ?? "";
  return (path: string) => withQuery(path, query);
}
