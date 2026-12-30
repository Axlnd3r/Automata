import { indexedDBStorage } from "@zama-fhe/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { zamaConfig } from "./zama";

const cacheKey = "zama:decrypt:requester:contract:handle";

describe("Zama storage boundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("never persists decrypted values or a new decrypt index, including late SDK writes", async () => {
    const save = vi.spyOn(indexedDBStorage, "set").mockResolvedValue(undefined);
    await zamaConfig.storage.set(cacheKey, 14_000_000n);
    await zamaConfig.storage.set("zama:decrypt:keys", [cacheKey]);
    expect(save).not.toHaveBeenCalled();
  });

  it("ignores plaintext left by older clients", async () => {
    vi.spyOn(indexedDBStorage, "get").mockResolvedValue(14_000_000n);
    expect(await zamaConfig.storage.get(cacheKey)).toBeNull();
  });

  it("keeps credential storage and SDK cleanup available", async () => {
    const save = vi.spyOn(indexedDBStorage, "set").mockResolvedValue(undefined);
    const remove = vi.spyOn(indexedDBStorage, "delete").mockResolvedValue(undefined);
    await zamaConfig.storage.set("credential", "test");
    await zamaConfig.storage.delete(cacheKey);
    expect(save).toHaveBeenCalledWith("credential", "test");
    expect(remove).toHaveBeenCalledWith(cacheKey);
    expect(zamaConfig.permitStorage).toBe(indexedDBStorage);
  });
});
