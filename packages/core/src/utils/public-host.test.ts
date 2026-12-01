import { describe, expect, test } from "bun:test";
import { isPublicAddress, isPublicUrl } from "./public-host";

describe("isPublicAddress", () => {
  test("blocks loopback, private, link-local and mapped private addresses", () => {
    for (const address of [
      "127.0.0.1",
      "10.2.3.4",
      "172.16.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "::1",
      "fe80::1",
      "fd00::1",
      "::ffff:10.0.0.1",
    ]) {
      expect(isPublicAddress(address)).toBe(false);
    }
  });

  test("allows public addresses", () => {
    for (const address of ["8.8.8.8", "172.32.0.1", "2606:4700::1", "::ffff:1.1.1.1"]) {
      expect(isPublicAddress(address)).toBe(true);
    }
  });
});

describe("isPublicUrl", () => {
  test("rejects private literals, localhost and other protocols", async () => {
    expect(await isPublicUrl("http://127.0.0.1:3000/")).toBe(false);
    expect(await isPublicUrl("http://[::1]/")).toBe(false);
    expect(await isPublicUrl("http://localhost/")).toBe(false);
    expect(await isPublicUrl("file:///etc/passwd")).toBe(false);
    expect(await isPublicUrl("https://8.8.8.8/")).toBe(true);
  });
});
