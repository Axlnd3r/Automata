import { afterEach, describe, expect, it, vi } from "vitest";
import { NotEntitledError } from "@zama-fhe/sdk";
import { decryptWithRetry } from "./decrypt";

const handle = "0xabc";
const vault = "0x0000000000000000000000000000000000000001";

describe("decryptWithRetry wallet lifetime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("preserves an ACL denial without a retry or temporary failure wrapper", async () => {
    const denied = new NotEntitledError({ account: vault, contractAddress: vault, encryptedValue: handle });
    const decryptValues = vi.fn().mockRejectedValue(denied);
    const read = decryptWithRetry({ decryption: { decryptValues } }, handle, vault, 2, new AbortController().signal);
    await expect(read).rejects.toBe(denied);
    expect(decryptValues).toHaveBeenCalledTimes(1);
  });

  it("does not start a decryption after the wallet changes", async () => {
    const decryptValues = vi.fn().mockResolvedValue({ [handle]: 7n });
    const signal = AbortSignal.abort();
    await expect(decryptWithRetry({ decryption: { decryptValues } }, handle, vault, 3, signal)).rejects.toBe(
      signal.reason,
    );
    expect(decryptValues).not.toHaveBeenCalled();
  });

  it("discards a response that finishes after the view closes", async () => {
    const controller = new AbortController();
    const decryptValues = vi.fn(async () => {
      controller.abort();
      return { [handle]: 7n };
    });
    const pending = decryptWithRetry({ decryption: { decryptValues } }, handle, vault, 3, controller.signal);
    await expect(pending).rejects.toBe(controller.signal.reason);
    expect(decryptValues).toHaveBeenCalledTimes(1);
  });

  it("cancels the retry timer when the view closes", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const decryptValues = vi
      .fn()
      .mockRejectedValueOnce(new Error("pending"))
      .mockResolvedValue({ [handle]: 7n });
    const pending = decryptWithRetry({ decryption: { decryptValues } }, handle, vault, 3, controller.signal);
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    controller.abort();
    expect(vi.getTimerCount()).toBe(0);
    await expect(pending).rejects.toBe(controller.signal.reason);
    expect(decryptValues).toHaveBeenCalledTimes(1);
  });

  it("retries an active request and preserves bigint precision", async () => {
    vi.useFakeTimers();
    const amount = (1n << 64n) - 1n;
    const decryptValues = vi
      .fn()
      .mockRejectedValueOnce(new Error("pending"))
      .mockResolvedValue({ [handle]: amount });
    const pending = decryptWithRetry({ decryption: { decryptValues } }, handle, vault, 2, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(1_500);
    await expect(pending).resolves.toBe(amount);
    expect(decryptValues).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
});
