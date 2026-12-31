import { keccak256, toHex, getAddress, isAddress, isHex, type Address, type Hex } from "viem";

// Shared by the browser (which signs) and the Route Handlers (which verify).

export type VerifierAction = "list" | "verify" | "reserve" | "batch";

export interface VerifierAuth {
  address: Address;
  nonce: string;
  signature: Hex;
}

export const AUTH_HEADERS = {
  address: "x-automata-address",
  nonce: "x-automata-nonce",
  signature: "x-automata-signature",
} as const;

export function mutationDigest(
  vault: Address,
  chainId: number,
  ids: string[],
  epoch?: number,
  hash?: Hex,
  previous?: Hex,
) {
  return keccak256(toHex(JSON.stringify([vault, chainId, ids, epoch, hash, previous])));
}

/** Show the deployment in the wallet, including for read-only requests that have no mutation digest. */
export function verifierMessage(
  vault: Address,
  chainId: number,
  campaignId: bigint,
  action: VerifierAction,
  nonce: string,
  digest?: Hex,
): string {
  return [
    "Automata verifier access",
    `Chain ID: ${chainId}`,
    `Vault: ${getAddress(vault)}`,
    `Campaign: ${campaignId.toString()}`,
    `Action: ${action}`,
    `Nonce: ${nonce}`,
    ...(digest ? [`Request digest: ${digest}`] : []),
    "This signature authorizes the stated verifier action. It does not send a transaction.",
  ].join("\n");
}

export function isVerifierNonce(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
}

/** Validates the shape of untrusted auth fields from a request. */
export function parseVerifierAuth(raw: {
  address: unknown;
  nonce: unknown;
  signature: unknown;
}): VerifierAuth | undefined {
  const { address, nonce, signature } = raw;
  if (typeof address !== "string" || !isAddress(address)) return undefined;
  if (!isVerifierNonce(nonce)) return undefined;
  if (typeof signature !== "string" || !isHex(signature)) return undefined;
  return { address: getAddress(address), nonce, signature };
}
