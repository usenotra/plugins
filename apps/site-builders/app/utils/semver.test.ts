import { expect, test } from "bun:test";
import { nextPatchVersion } from "./semver";

test("nextPatchVersion bumps the highest version and starts at the first one", () => {
  expect(nextPatchVersion([], "1.0.0")).toBe("1.0.0");
  expect(nextPatchVersion(["1.0.0", "1.0.9", "1.0.10"], "1.0.0")).toBe("1.0.11");
  expect(nextPatchVersion(["2.1.0", "1.9.9", "bad"], "1.0.0")).toBe("2.1.1");
});
