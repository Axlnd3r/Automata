import { SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { mutationDigest } from "@/lib/verifierAuth";
import { readCampaign } from "@/lib/chain";
import { handle, readJsonBody } from "@/lib/http";
import { getStore } from "@/lib/redis";
import { verifyRegistrations } from "@/lib/registrations";
import { authFromHeaders, authorizeVerifier, requireCampaignId, requireIds } from "@/lib/verifierAccess";

/** POST /api/registrations/verify — verifier only: pending → verified. */
export function POST(request: Request) {
  return handle(async () => {
    const body = await readJsonBody(request);
    const campaignId = requireCampaignId(body.campaignId);
    const ids = requireIds(body.ids);
    const store = getStore();
    await authorizeVerifier(
      store,
      campaignId,
      "verify",
      authFromHeaders(request),
      async (id) => {
        return (await readCampaign(id))?.verifier;
      },
      mutationDigest(VAULT, SUPPORTED_CHAIN_ID, ids),
    );
    return Response.json({ registrations: await verifyRegistrations(store, campaignId, ids) });
  });
}
