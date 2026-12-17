import { BaseError, ContractFunctionRevertedError } from "viem";

/** True when `error` is a contract revert with the custom error `errorName`. */
export function isRevert(error: unknown, errorName: string): boolean {
  const revert = error instanceof BaseError ? error.walk((e) => e instanceof ContractFunctionRevertedError) : null;
  return revert instanceof ContractFunctionRevertedError && revert.data?.errorName === errorName;
}

// The SDK and viem wrap failures, keeping the original error in `cause` (an RPC revert, a
// relayer response, a rejected signature). Joining the chain shows the user the actual reason.
export function describeError(error: unknown, fallback: string): string {
  const messages: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current !== undefined && current !== null; depth++) {
    const message =
      current instanceof Error
        ? ((current as Error & { shortMessage?: string }).shortMessage ?? current.message)
        : typeof current === "string"
          ? current
          : JSON.stringify(current);
    if (message && !messages.includes(message)) messages.push(message);
    current = current instanceof Error ? current.cause : undefined;
  }
  return messages.length > 0 ? messages.join(" — ") : fallback;
}
