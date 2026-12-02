import { type Collection, type CustomCodeLocation, framer, type ProjectInfo, type PublishInfo } from "framer-plugin";
import { Context, Effect, Layer } from "effect";
import { FramerError, MissingPermission } from "../errors";

export const framerCall = <A>(operation: string, run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: (cause) => new FramerError({ operation, cause }) }).pipe(
    Effect.withSpan(`Framer.${operation}`),
  );

export class FramerApi extends Context.Service<
  FramerApi,
  {
    readonly getProjectData: (key: string) => Effect.Effect<string | null, FramerError>;
    readonly setProjectData: (
      key: string,
      value: string | null,
    ) => Effect.Effect<void, FramerError | MissingPermission>;
    readonly getProjectInfo: Effect.Effect<ProjectInfo, FramerError>;
    readonly getPublishInfo: Effect.Effect<PublishInfo, FramerError>;
    readonly setCustomCode: (location: CustomCodeLocation, html: string | null) => Effect.Effect<void, FramerError>;
    readonly getCollections: Effect.Effect<ReadonlyArray<Collection>, FramerError>;
  }
>()("@notra-plugins/framer/services/FramerApi") {
  static readonly layer = Layer.succeed(
    FramerApi,
    FramerApi.of({
      getProjectData: (key) => framerCall("read plugin data", () => framer.getPluginData(key)),
      setProjectData: (key, value) =>
        framer.isAllowedTo("setPluginData")
          ? framerCall("save plugin data", () => framer.setPluginData(key, value))
          : Effect.fail(new MissingPermission({ action: "change the Notra tracking settings" })),
      getProjectInfo: framerCall("read the project", () => framer.getProjectInfo()),
      getPublishInfo: framerCall("read publish info", () => framer.getPublishInfo()),
      setCustomCode: (location, html) =>
        framerCall("update custom code", () => framer.setCustomCode({ location, html })),
      getCollections: framerCall("list collections", () => framer.getCollections()),
    }),
  );
}
