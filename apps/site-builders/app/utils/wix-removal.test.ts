import { expect, test } from "bun:test";
import { isStaleRemoval } from "./wix-removal";

const issuedAt = Date.parse("2026-12-01T10:00:00.000Z");

test("keeps a site whose dashboard opened after Wix sent the removal", () => {
  expect(isStaleRemoval(new Date("2026-12-01T10:05:00.000Z"), issuedAt)).toBe(true);
});

test("deletes when the dashboard last opened before the removal, never opened, or the event has no time", () => {
  expect(isStaleRemoval(new Date("2026-12-01T09:55:00.000Z"), issuedAt)).toBe(false);
  expect(isStaleRemoval(null, issuedAt)).toBe(false);
  expect(isStaleRemoval(new Date("2026-12-01T10:05:00.000Z"), null)).toBe(false);
});
