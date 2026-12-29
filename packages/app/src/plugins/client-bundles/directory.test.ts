import { expect, it } from "vitest";
import { hostBundleDirectory } from "./directory";

it("gives each host a directory of its own", () => {
  expect(hostBundleDirectory("file:///cache/", "srv_XWPW13EZTDZ-")).toBe(
    "file:///cache/plugin-client-bundles/srv_XWPW13EZTDZ-/",
  );
  expect(hostBundleDirectory("file:///cache/", "my.host")).toBe(
    "file:///cache/plugin-client-bundles/my.host/",
  );
});

it.each(["", ".", "..", "...", "../attachments", "a/b", "a\\b", "%2e%2e", "..%2Fattachments"])(
  "refuses a server id that could name another directory: %j",
  (serverId) => {
    expect(() => hostBundleDirectory("file:///cache/", serverId)).toThrow();
  },
);

it("needs a cache directory", () => {
  expect(() => hostBundleDirectory(null, "srv_a")).toThrow();
});
