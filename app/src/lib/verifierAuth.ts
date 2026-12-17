import { getAddress, isAddress, isHex, type Address, type Hex } from "viem";

// Shared by the browser (which signs) and the Route Handlers (which verify).

export type VerifierAction = "list" | "verify" | "batch";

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

/** The exact text the verifier signs. Naming the campaign and action stops a signature being reused elsewhere. */
export function verifierMessage(campaignId: bigint, action: VerifierAction, nonce: string): string {
  return [
    "Automata verifier access",
    `Campaign: ${campaignId.toString()}`,
    `Action: ${action}`,
    `Nonce: ${nonce}`,
    "This signature only proves you are the campaign verifier. It does not send a transaction.",
  ].join("\n");
}

/** Validates the shape of untrusted auth fields from a request. */
export function parseVerifierAuth(raw: {
  address: unknown;
  nonce: unknown;
  signature: unknown;
}): VerifierAuth | undefined {
  const { address, nonce, signature } = raw;
  if (typeof address !== "string" || !isAddress(address)) return undefined;
  if (typeof nonce !== "string" || !/^[0-9a-f]{32}$/.test(nonce)) return undefined;
  if (typeof signature !== "string" || !isHex(signature)) return undefined;
  return { address: getAddress(address), nonce, signature };
}
