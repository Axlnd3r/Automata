import { isHash } from "viem";
import { chainTime, readCampaign } from "@/lib/chain";
import { SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { handle, HttpError, readJsonBody } from "@/lib/http";
import { getStore } from "@/lib/redis";
import { reserveBatch } from "@/lib/registrations";
import { authFromHeaders, authorizeVerifier, requireCampaignId, requireIds } from "@/lib/verifierAccess";
import { mutationDigest } from "@/lib/verifierAuth";

export function POST(request: Request) {
  return handle(async () => {
    const body = await readJsonBody(request);
    const id = requireCampaignId(body.campaignId);
    const ids = requireIds(body.ids);
    const { epoch, digest, previous } = body;
    if (typeof epoch !== "number" || !Number.isSafeInteger(epoch) || epoch < 1) {
      throw new HttpError("Reload the campaign to select a valid epoch.", 400);
    }
    if (
      typeof digest !== "string" ||
      !isHash(digest) ||
      (previous !== undefined && (typeof previous !== "string" || !isHash(previous)))
    ) {
      throw new HttpError("Invalid batch reference. Encrypt the batch again.", 400);
    }
    const store = getStore();
    await authorizeVerifier(
      store,
      id,
      "reserve",
      authFromHeaders(request),
      async () => {
        const campaign = await readCampaign(id);
        if (!campaign) return undefined;
        if (campaign.lastEpoch + 1n !== BigInt(epoch)) {
          throw new HttpError("The epoch changed. Reload registrations and reconcile the original receipt.", 409);
        }
        if ((await chainTime()) > campaign.referralDeadline) {
          throw new HttpError("The referral window has closed. Only receipt recovery is available.", 409);
        }
        return campaign.verifier;
      },
      mutationDigest(VAULT, SUPPORTED_CHAIN_ID, ids, epoch, digest, previous),
    );
    const reservation = await reserveBatch(store, id, ids, epoch, digest, previous);
    return Response.json({ reservation });
  });
}
