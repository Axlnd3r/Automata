"use client";

import type { Address, Hex } from "viem";
import { useSignMessage } from "wagmi";
import { getJson, postJson } from "./api";
import { SUPPORTED_CHAIN_ID, VAULT } from "./contracts";
import type { RegistrationSheet, Reservation } from "./batchStore";
import type { Registration } from "./registrations";
import { AUTH_HEADERS, mutationDigest, verifierMessage, type VerifierAction } from "./verifierAuth";

type RegistrationsResponse = { registrations: Registration[] };

/**
 * Verifier-only API calls. Each one asks the wallet to sign a one-time message (no transaction),
 * which the server checks against `campaign(id).verifier` onchain.
 */
export function useVerifierApi(campaignId: bigint, account: Address) {
  const { mutateAsync: signMessage } = useSignMessage();

  async function authHeaders(action: VerifierAction, digest?: Hex): Promise<Record<string, string>> {
    const { nonce } = await getJson<{ nonce: string }>(`/api/nonce?address=${account}`);
    const message = verifierMessage(VAULT, SUPPORTED_CHAIN_ID, campaignId, action, nonce, digest);
    const signature = await signMessage({ account, message });
    return { [AUTH_HEADERS.address]: account, [AUTH_HEADERS.nonce]: nonce, [AUTH_HEADERS.signature]: signature };
  }

  return {
    list: async () =>
      getJson<RegistrationSheet>(`/api/registrations?campaignId=${campaignId}`, await authHeaders("list")),
    reserve: async (ids: string[], epoch: number, digest: Hex, previous?: Hex) =>
      (
        await postJson<{ reservation: Reservation }>(
          "/api/registrations/reserve",
          { campaignId: campaignId.toString(), ids, epoch, digest, previous },
          await authHeaders("reserve", mutationDigest(VAULT, SUPPORTED_CHAIN_ID, ids, epoch, digest, previous)),
        )
      ).reservation,
    verify: async (ids: string[]) =>
      (
        await postJson<RegistrationsResponse>(
          "/api/registrations/verify",
          { campaignId: campaignId.toString(), ids },
          await authHeaders("verify", mutationDigest(VAULT, SUPPORTED_CHAIN_ID, ids)),
        )
      ).registrations,
    markBatched: async (ids: string[], epoch: number, txHash: Hex) =>
      (
        await postJson<RegistrationsResponse>(
          "/api/registrations/batch",
          { campaignId: campaignId.toString(), ids, epoch, txHash },
          await authHeaders("batch", mutationDigest(VAULT, SUPPORTED_CHAIN_ID, ids, epoch, txHash)),
        )
      ).registrations,
  };
}
