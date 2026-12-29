import { z } from "zod";
import type { HostDirectory } from "@getpaseo/protocol/hosts";
import { readValidatedJson, type ValidatedStorage } from "@/storage/validated-storage";

const STORAGE_KEY = "@paseo:routed-host-registrations";

/**
 * By origin, then by serverId, the registration the origin listed that host under. It tells a host
 * its origin removed from one whose registration has no serverId for now, because its identity is
 * being replaced. Saved apart from the host registry, where builds that don't know the record would
 * reject the hosts carrying it.
 */
export type RoutedRegistrations = Record<string, Record<string, string>>;
const RoutedRegistrationsSchema = z.record(z.string(), z.record(z.string(), z.string()));

export interface RoutedRegistrationsStorage extends ValidatedStorage {
  setItem(key: string, value: string): Promise<void>;
}

export async function readRoutedRegistrations(
  storage: RoutedRegistrationsStorage,
): Promise<RoutedRegistrations> {
  return (await readValidatedJson(storage, STORAGE_KEY, RoutedRegistrationsSchema)) ?? {};
}

export function writeRoutedRegistrations(
  storage: RoutedRegistrationsStorage,
  registrations: RoutedRegistrations,
): Promise<void> {
  return storage.setItem(STORAGE_KEY, JSON.stringify(registrations));
}

/** Which of `routedServerIds`, the hosts routed through an origin, its directory shows removed. */
export function findRemovedHosts(
  registrations: RoutedRegistrations,
  routedServerIds: readonly string[],
  directory: HostDirectory,
): string[] {
  if (directory.hostCount !== undefined && directory.hostCount !== directory.hosts.length)
    return [];
  const known = registrations[directory.self.serverId] ?? {};
  const listed = new Set(directory.hosts.map((target) => target.serverId));
  return routedServerIds.filter((serverId) => {
    if (listed.has(serverId)) return false;
    const registrationId = known[serverId];
    // Without a record, the route could belong to any registration that has been online and has
    // lost its serverId. One that has never been online is most likely another host.
    const awaitsIdentity = directory.hosts.some(
      (target) =>
        target.serverId === null &&
        (registrationId === undefined
          ? target.lastOnlineAt !== null
          : target.registrationId === registrationId),
    );
    return !awaitsIdentity;
  });
}

/** `registrations` with what `directory` lists, and what was known of the other routed hosts. */
export function recordRegistrations(
  registrations: RoutedRegistrations,
  routedServerIds: readonly string[],
  directory: HostDirectory,
): RoutedRegistrations {
  const known = registrations[directory.self.serverId] ?? {};
  const next: Record<string, string> = {};
  for (const { serverId, registrationId } of directory.hosts) {
    if (serverId !== null) next[serverId] ??= registrationId;
  }
  for (const serverId of routedServerIds) {
    const registrationId = known[serverId];
    if (registrationId !== undefined) next[serverId] ??= registrationId;
  }
  return { ...registrations, [directory.self.serverId]: next };
}
