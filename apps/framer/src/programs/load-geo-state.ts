import { Effect, Option } from "effect";
import { Account } from "../services/account";
import { Geo } from "../services/geo";

export const loadGeoState = Effect.gen(function* () {
  const account = yield* Account;
  const geo = yield* Geo;
  const [current, config, hosts] = yield* Effect.all([account.current, geo.config, geo.siteHosts]);
  return {
    connected: Option.isSome(current),
    organizationName: Option.getOrNull(Option.flatMapNullishOr(current, (value) => value.credentials.organizationName)),
    config: Option.getOrNull(config),
    hosts,
  };
}).pipe(Effect.withSpan("loadGeoState"));
