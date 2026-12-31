import { getAddress, isAddress } from "viem";
import { chainTime, isPromoter, readCampaign } from "@/lib/chain";
import { clientIp, handle, HttpError, readJsonBody } from "@/lib/http";
import { allowRequest, getStore } from "@/lib/redis";
import { cleanDisplayName, createRegistration, registrationSheet } from "@/lib/registrations";
import { authFromHeaders, authorizeVerifier, requireCampaignId } from "@/lib/verifierAccess";

/**
 * POST /api/registrations — public. Creates a `pending` mock registration for a promoter's
 * referral link and returns only its ID. Stores a display name, no email (AGENTS.md section 9).
 */
export function POST(request: Request) {
  return handle(async () => {
    const store = getStore();
    if (!(await allowRequest("register", clientIp(request)))) {
      throw new HttpError("Too many registrations from this network. Try again in 10 minutes.", 429);
    }
    const body = await readJsonBody(request);
    const campaignId = requireCampaignId(body.campaignId);
    const displayName = cleanDisplayName(body.displayName);
    if (typeof body.promoter !== "string" || !isAddress(body.promoter)) {
      throw new HttpError("This referral link has no valid promoter address.", 400);
    }
    const promoter = getAddress(body.promoter);

    const campaign = await readCampaign(campaignId);
    if (!campaign) throw new HttpError(`Campaign ${campaignId} does not exist.`, 404);
    if ((await chainTime()) > campaign.referralDeadline) {
      throw new HttpError("Registrations for this campaign have closed.", 409);
    }
    if (!(await isPromoter(campaignId, promoter))) {
      throw new HttpError("This referral link is not for a promoter of this campaign.", 400);
    }

    const registration = await createRegistration(store, campaignId, promoter, displayName, Date.now());
    return Response.json({ id: registration.id }, { status: 201 });
  });
}

/** GET /api/registrations?campaignId= — verifier only: the list includes plaintext counts per promoter. */
export function GET(request: Request) {
  return handle(async () => {
    const campaignId = requireCampaignId(new URL(request.url).searchParams.get("campaignId"));
    const store = getStore();
    await authorizeVerifier(store, campaignId, "list", authFromHeaders(request), async (id) => {
      return (await readCampaign(id))?.verifier;
    });
    return Response.json(await registrationSheet(store, campaignId), { headers: { "Cache-Control": "no-store" } });
  });
}
