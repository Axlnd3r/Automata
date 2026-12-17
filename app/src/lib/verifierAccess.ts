import { verifyMessage, type Address } from "viem";
import { parseCampaignId } from "./format";
import { HttpError } from "./http";
import { consumeNonce, type KeyValueStore } from "./registrations";
import { AUTH_HEADERS, parseVerifierAuth, verifierMessage, type VerifierAction, type VerifierAuth } from "./verifierAuth";

// Server-only. A verifier request carries an address, a one-time nonce and a signature over
// `verifierMessage`. The address must match `campaign(id).verifier` onchain (BLUEPRINT 8.2).

export function requireCampaignId(value: unknown): bigint {
  const id = typeof value === "string" ? parseCampaignId(value) : undefined;
  if (id === undefined) throw new HttpError("campaignId must be a positive whole number.", 400);
  return id;
}

/** Registration IDs from a request body: 1 to 1000 strings. */
export function requireIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 1000) {
    throw new HttpError("ids must be a list of 1 to 1000 registration IDs.", 400);
  }
  if (!value.every((id): id is string => typeof id === "string" && id.length <= 64)) {
    throw new HttpError("Every registration ID must be a string.", 400);
  }
  return value;
}

export function authFromHeaders(request: Request): VerifierAuth | undefined {
  return parseVerifierAuth({
    address: request.headers.get(AUTH_HEADERS.address),
    nonce: request.headers.get(AUTH_HEADERS.nonce),
    signature: request.headers.get(AUTH_HEADERS.signature),
  });
}

export async function authorizeVerifier(
  store: KeyValueStore,
  campaignId: bigint,
  action: VerifierAction,
  auth: VerifierAuth | undefined,
  readVerifier: (id: bigint) => Promise<Address | undefined>,
): Promise<Address> {
  if (!auth) throw new HttpError("Sign the verifier message first: the request has no valid signature.", 401);
  let valid = false;
  try {
    valid = await verifyMessage({
      address: auth.address,
      message: verifierMessage(campaignId, action, auth.nonce),
      signature: auth.signature,
    });
  } catch {
    valid = false;
  }
  if (!valid) throw new HttpError("The signature does not match the address. Sign again.", 401);
  // Consumed only after the signature checks out, so a forged request cannot burn a real nonce.
  if (!(await consumeNonce(store, auth.address, auth.nonce))) {
    throw new HttpError("This signature expired or was already used. Sign again.", 401);
  }
  const verifier = await readVerifier(campaignId);
  if (!verifier) throw new HttpError(`Campaign ${campaignId} does not exist.`, 404);
  if (verifier !== auth.address) throw new HttpError("Only this campaign's verifier can do this.", 403);
  return auth.address;
}
