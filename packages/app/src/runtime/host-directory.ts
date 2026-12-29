import type { HostDirectory } from "@getpaseo/protocol/hosts";
import {
  recoverUnreadableHost,
  routedConnectionId,
  setAsideUnreadableHost,
  upsertHostConnectionInProfiles,
  withoutHostConnection,
  type HostConnection,
  type HostProfile,
  type RegisteredHosts,
} from "@/types/host-connection";
import {
  findRemovedHosts,
  recordRegistrations,
  type RoutedRegistrations,
} from "./routed-registrations";

/**
 * Makes the routes of `registered` match the directories of their origins. Every listed host gets
 * its routes before any unlisted one loses its own, so a host that moved from one origin to another
 * stays. Returns the same `hosts` when nothing changes.
 */
export function applyHostDirectories(
  registered: RegisteredHosts,
  directories: readonly HostDirectory[],
  registrations: RoutedRegistrations,
): RegisteredHosts & { removedServerIds: string[]; registrations: RoutedRegistrations } {
  let next = registered;
  for (const directory of directories) next = addListedRoutes(next, directory);
  const removedServerIds: string[] = [];
  for (const directory of directories) {
    const removed = findRemovedHosts(
      registrations,
      routedServerIds(next.hosts, directory),
      directory,
    );
    if (removed.length > 0) {
      const dropped = dropRoutes(next, directory, removed);
      next = dropped;
      removedServerIds.push(...dropped.removedServerIds);
    }
    registrations = recordRegistrations(
      registrations,
      routedServerIds(next.hosts, directory),
      directory,
    );
  }
  return { ...next, removedServerIds, registrations };
}

function routedServerIds(hosts: readonly HostProfile[], directory: HostDirectory): string[] {
  const routeId = routedConnectionId(directory.self.serverId);
  return hosts
    .filter((host) => host.connections.some((connection) => connection.id === routeId))
    .map((host) => host.serverId);
}

function addListedRoutes(
  { hosts, unreadable }: RegisteredHosts,
  directory: HostDirectory,
): RegisteredHosts {
  const originServerId = directory.self.serverId;
  const connection: HostConnection = {
    id: routedConnectionId(originServerId),
    type: "routed",
    originServerId,
  };
  for (const { serverId, label } of directory.hosts) {
    if (!serverId || serverId === originServerId) continue;
    ({ hosts, unreadable } = recoverUnreadableHost({ hosts, unreadable }, serverId, connection));
    hosts = upsertHostConnectionInProfiles({
      profiles: hosts,
      serverId,
      label: label ?? undefined,
      connection,
    }).profiles;
  }
  return { hosts, unreadable };
}

/** Drops the route from the `unlisted` hosts, and removes those left with no connection. */
function dropRoutes(
  { hosts, unreadable }: RegisteredHosts,
  directory: HostDirectory,
  unlisted: readonly string[],
): RegisteredHosts & { removedServerIds: string[] } {
  const routeId = routedConnectionId(directory.self.serverId);
  const now = new Date().toISOString();
  const remaining: HostProfile[] = [];
  const removedServerIds: string[] = [];
  for (const host of hosts) {
    const kept = unlisted.includes(host.serverId)
      ? withoutHostConnection(host, routeId, now)
      : host;
    if (kept) {
      remaining.push(kept);
      continue;
    }
    // Another build can still reach this host, so what this device keeps for it stays.
    const setAside = setAsideUnreadableHost(unreadable, host);
    if (setAside) unreadable = setAside;
    else removedServerIds.push(host.serverId);
  }
  return { hosts: remaining, unreadable, removedServerIds };
}
