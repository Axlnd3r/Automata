import { getAddress, isAddress } from "viem";
import { clientIp, handle, HttpError } from "@/lib/http";
import { allowRequest, getStore } from "@/lib/redis";
import { issueNonce } from "@/lib/registrations";

/** GET /api/nonce?address= — a one-time nonce for the verifier to sign (TTL 10 minutes). */
export function GET(request: Request) {
  return handle(async () => {
    const address = new URL(request.url).searchParams.get("address") ?? "";
    if (!isAddress(address)) throw new HttpError("address must be a valid address.", 400);
    const store = getStore();
    if (!(await allowRequest("nonce", clientIp(request)))) {
      throw new HttpError("Too many requests. Wait a minute and try again.", 429);
    }
    return Response.json({ nonce: await issueNonce(store, getAddress(address)) });
  });
}
