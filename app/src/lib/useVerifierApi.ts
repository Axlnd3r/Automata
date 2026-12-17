"use client";

import type { Address, Hex } from "viem";
import { useSignMessage } from "wagmi";
import { getJson, postJson } from "./api";
import type { Registration } from "./registrations";
import { AUTH_HEADERS, verifierMessage, type VerifierAction } from "./verifierAuth";

type RegistrationsResponse = { registrations: Registration[] };

/**
 * Verifier-only API calls. Each one asks the wallet to sign a one-time message (no transaction),
 * which the server checks against `campaign(id).verifier` onchain.
 */
export function useVerifierApi(campaignId: bigint, account: Address) {
  const { mutateAsync: signMessage } = useSignMessage();

  async function authHeaders(action: VerifierAction): Promise<Record<string, string>> {
    const { nonce } = await getJson<{ nonce: string }>(`/api/nonce?address=${account}`);
    const signature = await signMessage({ message: verifierMessage(campaignId, action, nonce) });
    return { [AUTH_HEADERS.address]: account, [AUTH_HEADERS.nonce]: nonce, [AUTH_HEADERS.signature]: signature };
  }

  return {
    list: async () =>
      (await getJson<RegistrationsResponse>(`/api/registrations?campaignId=${campaignId}`, await authHeaders("list")))
        .registrations,
    verify: async (ids: string[]) =>
      (
        await postJson<RegistrationsResponse>(
          "/api/registrations/verify",
          { campaignId: campaignId.toString(), ids },
          await authHeaders("verify"),
        )
      ).registrations,
    markBatched: async (ids: string[], epoch: number, txHash: Hex) =>
      (
        await postJson<RegistrationsResponse>(
          "/api/registrations/batch",
          { campaignId: campaignId.toString(), ids, epoch, txHash },
          await authHeaders("batch"),
        )
      ).registrations,
  };
}
