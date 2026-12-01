import type { PrismaClient } from "@prisma/client";
import { Context, Effect, Layer } from "effect";
import prisma from "../db.server";
import { DatabaseError } from "../errors";

export class Database extends Context.Service<
  Database,
  {
    use<A>(operation: string, run: (client: PrismaClient) => Promise<A>): Effect.Effect<A, DatabaseError>;
  }
>()("@notra-ecommerce/shopify/Database") {
  static readonly layer = Layer.succeed(
    Database,
    Database.of({
      use: (operation, run) =>
        Effect.tryPromise({
          try: () => run(prisma),
          catch: (cause) => new DatabaseError({ operation, cause }),
        }).pipe(Effect.withSpan(`Database.${operation}`)),
    }),
  );
}
