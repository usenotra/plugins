import { describe, expect, test } from "bun:test";
import { Effect } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { publicOnly } from "./public-client";

const fakeClient = (redirects: Record<string, string>, requested: Array<string>) =>
  HttpClient.make((request) =>
    Effect.sync(() => {
      requested.push(request.url);
      const location = redirects[request.url];
      return HttpClientResponse.fromWeb(
        request,
        location ? new Response(null, { status: 302, headers: { location } }) : new Response("ok"),
      );
    }),
  );

describe("publicOnly", () => {
  test("refuses a redirect from a public address to a private one before sending it", async () => {
    const requested: Array<string> = [];
    const client = publicOnly(fakeClient({ "https://8.8.8.8/": "http://127.0.0.1:3000/admin" }, requested));
    const result = await Effect.runPromise(Effect.result(client.get("https://8.8.8.8/")));
    expect(result._tag).toBe("Failure");
    expect(requested).toEqual(["https://8.8.8.8/"]);
  });

  test("follows redirects between public addresses", async () => {
    const requested: Array<string> = [];
    const client = publicOnly(fakeClient({ "https://8.8.8.8/": "https://1.1.1.1/" }, requested));
    const response = await Effect.runPromise(client.get("https://8.8.8.8/"));
    expect(response.status).toBe(200);
    expect(requested).toEqual(["https://8.8.8.8/", "https://1.1.1.1/"]);
  });

  test("refuses a private address on the first request", async () => {
    const requested: Array<string> = [];
    const result = await Effect.runPromise(
      Effect.result(publicOnly(fakeClient({}, requested)).get("http://169.254.169.254/")),
    );
    expect(result._tag).toBe("Failure");
    expect(requested).toEqual([]);
  });
});
