import { describe, expect, it } from "vitest";
import type { HostDirectory } from "@getpaseo/protocol/hosts";
import {
  findRemovedHosts,
  recordRegistrations,
  type RoutedRegistrations,
} from "./routed-registrations";

/** A's directory, from registration IDs to the serverId each has now. */
function directory(
  registrations: Record<string, string | null>,
  lastOnlineAt: string | null = null,
): HostDirectory {
  return {
    self: { serverId: "srv_a", label: "A" },
    hosts: Object.entries(registrations).map(([registrationId, serverId]) => ({
      registrationId,
      serverId,
      label: null,
      source: { id: "user", key: registrationId },
      metadata: {},
      enabled: true,
      status: "connecting",
      targetDescription: "host:6767",
      lastOnlineAt,
      nextRetryAt: null,
      error: null,
    })),
  };
}

/** Applies A's directories in turn, and returns the hosts each one removed. */
function removedByEach(routed: string[], ...directories: HostDirectory[]): string[][] {
  let registrations: RoutedRegistrations = {};
  return directories.map((listed) => {
    const removed = findRemovedHosts(registrations, routed, listed);
    routed = routed.filter((serverId) => !removed.includes(serverId));
    registrations = recordRegistrations(registrations, routed, listed);
    return removed;
  });
}

describe("findRemovedHosts", () => {
  it("removes a host once its replaced registration turns out to be another host", () => {
    const listed: Record<string, string | null>[] = [
      { reg_1: "srv_b" },
      { reg_1: null },
      { reg_1: null, reg_2: "srv_d" },
      { reg_1: "srv_c" },
    ];

    expect(removedByEach(["srv_b"], ...listed.map((hosts) => directory(hosts)))).toEqual([
      [],
      [],
      [],
      ["srv_b"],
    ]);
  });

  it("keeps a route saved without a record only while it may belong to a registration seen online", () => {
    const seenOnline = directory({ reg_1: null }, "2026-01-01T00:00:00.000Z");

    expect(removedByEach(["srv_b"], seenOnline, directory({ reg_1: null }))).toEqual([
      [],
      ["srv_b"],
    ]);
  });
});
