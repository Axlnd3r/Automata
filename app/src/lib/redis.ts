import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { HttpError } from "./http";

let redis: Redis | undefined;

/** Route handlers initialize the server client only when storage is needed. */
export function getStore(): Redis {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url?.trim() || !token?.trim()) {
    throw new HttpError(
      "Registrations are not configured: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN on the server.",
      503,
    );
  }
  // Batch reservations compare the original JSON strings inside Redis (D-025).
  redis ??= new Redis({ url, token, automaticDeserialization: false });
  return redis;
}

const windows = {
  register: Ratelimit.fixedWindow(10, "10 m"),
  nonce: Ratelimit.fixedWindow(30, "1 m"),
  activity: Ratelimit.fixedWindow(30, "1 m"),
};

type Scope = keyof typeof windows;
const limiters: Partial<Record<Scope, Ratelimit>> = {};

export async function allowRequest(scope: Scope, client: string): Promise<boolean> {
  const limiter = (limiters[scope] ??= new Ratelimit({
    redis: getStore(),
    limiter: windows[scope],
    prefix: `rl:${scope}`,
    analytics: false,
    ephemeralCache: false,
    // The SDK otherwise treats a timeout as a successful check.
    timeout: 0,
  }));
  return (await limiter.limit(client)).success;
}
