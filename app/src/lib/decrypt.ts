import { NotEntitledError, type ZamaSDK } from "@zama-fhe/sdk";
import type { Address, Hex } from "viem";
import { isZeroHandle } from "./format";

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, delay);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

/**
 * Decrypts one handle the user may read, retrying with backoff: after a transaction is mined the
 * coprocessor may still be computing the new ciphertext (AGENTS.md section 8). A zero handle is 0.
 */
export async function decryptWithRetry(
  sdk: { decryption: Pick<ZamaSDK["decryption"], "decryptValues"> },
  handle: Hex,
  contractAddress: Address,
  attempts: number,
  signal: AbortSignal,
): Promise<bigint> {
  signal.throwIfAborted();
  if (isZeroHandle(handle)) return 0n;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    signal.throwIfAborted();
    try {
      const values = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress }]);
      signal.throwIfAborted();
      const value = values[handle];
      if (typeof value === "bigint") return value;
      if (typeof value === "number" || typeof value === "string") return BigInt(value);
      throw new Error("The relayer returned no value for this handle.");
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof NotEntitledError) throw error;
      lastError = error;
      if (attempt + 1 < attempts) await waitForRetry(Math.min(1_500 * 2 ** attempt, 12_000), signal);
    }
  }
  throw new Error("The value could not be decrypted yet. Wait a minute and reveal it again.", { cause: lastError });
}
