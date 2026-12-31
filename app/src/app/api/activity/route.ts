import { isHash } from "viem";
import { isActivityKind } from "@/lib/activity";
import { checkActivityTx, readCampaign } from "@/lib/chain";
import { clientIp, handle, HttpError, readJsonBody } from "@/lib/http";
import { allowRequest, getStore } from "@/lib/redis";
import { appendActivity, listActivity } from "@/lib/registrations";
import { requireCampaignId } from "@/lib/verifierAccess";

/** POST /api/activity — public. Logs a mined transaction after checking its receipt onchain. */
export function POST(request: Request) {
  return handle(async () => {
    const store = getStore();
    if (!(await allowRequest("activity", clientIp(request)))) {
      throw new HttpError("Too many requests. Wait a minute and try again.", 429);
    }
    const body = await readJsonBody(request);
    const campaignId = requireCampaignId(body.campaignId);
    const { kind, txHash } = body;
    if (!isActivityKind(kind)) throw new HttpError("kind is not a known activity.", 400);
    if (typeof txHash !== "string" || !isHash(txHash)) throw new HttpError("txHash must be a transaction hash.", 400);

    const campaign = await readCampaign(campaignId);
    if (!campaign) throw new HttpError(`Campaign ${campaignId} does not exist.`, 404);
    const at = await checkActivityTx(campaignId, kind, txHash, campaign.organizer);
    const logged = await appendActivity(store, campaignId, { kind, txHash, at });
    return Response.json({ logged });
  });
}

/** GET /api/activity?campaignId= — public: transaction hashes and times, never amounts. */
export function GET(request: Request) {
  return handle(async () => {
    const campaignId = requireCampaignId(new URL(request.url).searchParams.get("campaignId"));
    return Response.json({ activity: await listActivity(getStore(), campaignId) });
  });
}
