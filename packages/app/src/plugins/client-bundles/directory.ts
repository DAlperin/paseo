/**
 * Where a device keeps the plugin bundles of a host. A host names its own server id and file URIs
 * decode escapes, so an id that is not a plain directory name is refused.
 */
export function hostBundleDirectory(cacheDirectory: string | null, serverId: string): string {
  if (!cacheDirectory) throw new Error("Plugin bundle cache directory unavailable");
  if (!/^(?!\.+$)[\w.-]+$/.test(serverId)) {
    throw new Error("Server id cannot name a plugin bundle directory");
  }
  return `${cacheDirectory}plugin-client-bundles/${serverId}/`;
}
