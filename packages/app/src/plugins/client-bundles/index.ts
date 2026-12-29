import * as FileSystem from "expo-file-system/legacy";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import { hostBundleDirectory } from "./directory";
import { createPluginClientBundleStore } from "./store";

export function createHostPluginClientBundleStore(serverId: string) {
  const fileUri = (name: string) =>
    `${hostBundleDirectory(FileSystem.cacheDirectory, serverId)}${name}`;
  const ensureDirectory = async () => {
    const directory = fileUri("");
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    return directory;
  };
  return createPluginClientBundleStore(
    {
      async list() {
        return FileSystem.readDirectoryAsync(await ensureDirectory());
      },
      read: async (name) => FileSystem.readAsStringAsync(fileUri(name)),
      async writeAtomic(name, contents) {
        await ensureDirectory();
        const temporary = fileUri(`${randomUUID()}.tmp`);
        try {
          await FileSystem.writeAsStringAsync(temporary, contents);
          await FileSystem.moveAsync({ from: temporary, to: fileUri(name) });
        } finally {
          await FileSystem.deleteAsync(temporary, { idempotent: true });
        }
      },
      remove: async (name) => FileSystem.deleteAsync(fileUri(name), { idempotent: true }),
    },
    (contents) => digestStringAsync(CryptoDigestAlgorithm.SHA256, contents),
  );
}
