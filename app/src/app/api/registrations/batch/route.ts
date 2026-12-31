import { isHash } from "viem";
import { SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { mutationDigest } from "@/lib/verifierAuth";
import { checkBatchTx, readCampaign } from "@/lib/chain";
import { handle, HttpError, readJsonBody } from "@/lib/http";
import { getStore } from "@/lib/redis";
import { markBatched } from "@/lib/registrations";
import { authFromHeaders, authorizeVerifier, requireCampaignId, requireIds } from "@/lib/verifierAccess";

/**
 * POST /api/registrations/batch — verifier only: verified → batched, after the server finds
 * `BatchRecorded(id, epoch)` in the transaction receipt (BLUEPRINT 8.2).
 */
export function POST(request: Request) {
  return handle(async () => {
    const body = await readJsonBody(request);
    const campaignId = requireCampaignId(body.campaignId);
    const ids = requireIds(body.ids);
    const { epoch, txHash } = body;
    if (typeof epoch !== "number" || !Number.isSafeInteger(epoch) || epoch < 1) {
      throw new HttpError("epoch must be a positive whole number.", 400);
    }
    if (typeof txHash !== "string" || !isHash(txHash)) throw new HttpError("txHash must be a transaction hash.", 400);

    const store = getStore();
    const verifier = await authorizeVerifier(
      store,
      campaignId,
      "batch",
      authFromHeaders(request),
      async (id) => {
        return (await readCampaign(id))?.verifier;
      },
      mutationDigest(VAULT, SUPPORTED_CHAIN_ID, ids, epoch, txHash),
    );
    const digest = await checkBatchTx(campaignId, epoch, txHash, verifier);
    return Response.json({ registrations: await markBatched(store, campaignId, ids, epoch, txHash, digest) });
  });
}
