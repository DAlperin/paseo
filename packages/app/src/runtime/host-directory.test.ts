import { expect, it } from "vitest";
import type { HostDirectory } from "@getpaseo/protocol/hosts";
import { normalizeStoredHostProfile, type HostProfile } from "@/types/host-connection";
import { applyHostDirectories } from "./host-directory";

function directory(origin: string, ...listed: string[]): HostDirectory {
  return {
    self: { serverId: origin, label: origin },
    hosts: listed.map((serverId) => ({
      registrationId: `reg_${serverId}`,
      serverId,
      label: serverId,
      source: { id: "user", key: serverId },
      metadata: {},
      enabled: true,
      status: "online",
      targetDescription: "host:6767",
      lastOnlineAt: null,
      nextRetryAt: null,
      error: null,
    })),
  };
}

function hostRoutedThrough(origin: string): HostProfile {
  const host = normalizeStoredHostProfile({
    serverId: "srv_b",
    label: "My B",
    connections: [{ id: `via:${origin}`, type: "routed", originServerId: origin }],
  });
  if (!host) throw new Error("Expected a readable host");
  return host;
}

it("keeps a host that moved from one origin to another, with its name", () => {
  const registered = {
    hosts: [hostRoutedThrough("srv_a")],
    unreadable: { hosts: [], connectionsByServerId: new Map() },
  };

  const moved = applyHostDirectories(
    registered,
    [directory("srv_a"), directory("srv_c", "srv_b")],
    {},
  );

  expect(moved).toMatchObject({
    hosts: [{ label: "My B", connections: [{ id: "via:srv_c" }] }],
    removedServerIds: [],
    registrations: { srv_c: { srv_b: "reg_srv_b" } },
  });
});
