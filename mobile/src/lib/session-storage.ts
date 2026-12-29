import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// SecureStore values are limited in size on Android, so large Supabase
// session tokens are split into chunks. Keys stay within SecureStore's
// allowed characters (alphanumeric, ".", "-", "_").
const CHUNK_SIZE = 1800;
const native = Platform.OS !== "web";

const countKey = (key: string) => `${key}.__count`;
const chunkKey = (key: string, index: number) => `${key}.__chunk.${index}`;

async function readSecure(key: string): Promise<string | null> {
  const rawCount = await SecureStore.getItemAsync(countKey(key));
  if (rawCount) {
    const count = Number(rawCount);
    if (!Number.isInteger(count) || count < 1) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        SecureStore.getItemAsync(chunkKey(key, index)),
      ),
    );
    if (parts.some((part) => part == null)) return null;
    return parts.join("");
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecure(key: string): Promise<void> {
  const rawCount = await SecureStore.getItemAsync(countKey(key));
  const count = rawCount ? Number(rawCount) : 0;
  const keys = [key, countKey(key)];
  if (Number.isInteger(count) && count > 0) {
    for (let index = 0; index < count; index += 1) {
      keys.push(chunkKey(key, index));
    }
  }
  await Promise.all(
    keys.map((item) =>
      SecureStore.deleteItemAsync(item).catch(() => undefined),
    ),
  );
}

async function writeSecure(key: string, value: string): Promise<void> {
  await deleteSecure(key);
  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, value);
    return;
  }
  const parts: string[] = [];
  for (let start = 0; start < value.length; start += CHUNK_SIZE) {
    parts.push(value.slice(start, start + CHUNK_SIZE));
  }
  await SecureStore.setItemAsync(countKey(key), String(parts.length));
  for (let index = 0; index < parts.length; index += 1) {
    await SecureStore.setItemAsync(chunkKey(key, index), parts[index]);
  }
}

export const sessionStorage = {
  async getItem(key: string): Promise<string | null> {
    if (!native) return AsyncStorage.getItem(key);
    const value = await readSecure(key);
    if (value != null) return value;
    // Migrate a session saved by an older build in plain AsyncStorage.
    const legacy = await AsyncStorage.getItem(key);
    if (legacy != null) {
      await writeSecure(key, legacy);
      await AsyncStorage.removeItem(key);
    }
    return legacy;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (!native) {
      await AsyncStorage.setItem(key, value);
      return;
    }
    await writeSecure(key, value);
  },

  async removeItem(key: string): Promise<void> {
    if (!native) {
      await AsyncStorage.removeItem(key);
      return;
    }
    await deleteSecure(key);
  },
};
