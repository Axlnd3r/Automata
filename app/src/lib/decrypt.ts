import type { ZamaSDK } from "@zama-fhe/sdk";
import type { Address, Hex } from "viem";
import { isZeroHandle } from "./format";

/**
 * Decrypts one handle the user may read, retrying with backoff: after a transaction is mined the
 * coprocessor may still be computing the new ciphertext (AGENTS.md section 8). A zero handle is 0.
 */
export async function decryptWithRetry(
  sdk: ZamaSDK,
  handle: Hex,
  contractAddress: Address,
  attempts = 8,
): Promise<bigint> {
  if (isZeroHandle(handle)) return 0n;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const values = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress }]);
      const value = values[handle];
      if (typeof value === "bigint") return value;
      if (typeof value === "number" || typeof value === "string") return BigInt(value);
      throw new Error("The relayer returned no value for this handle.");
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(1_500 * 2 ** attempt, 12_000)));
    }
  }
  throw new Error("The value could not be decrypted yet. Wait a minute and reveal it again.", { cause: lastError });
}
