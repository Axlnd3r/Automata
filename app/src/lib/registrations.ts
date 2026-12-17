import { randomBytes, randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { Address } from "viem";
import type { Activity } from "./activity";
import { HttpError } from "./http";

// Server-only: imported by Route Handlers. Keys follow BLUEPRINT 8.1, plus `batch:` (one batch
// per epoch) and `rl:` (rate limit). Values are JSON strings, so reads never guess types.

/** The Redis commands this module uses. Tests pass an in-memory implementation. */
export interface KeyValueStore {
  hset(key: string, kv: Record<string, string>): Promise<number>;
  hgetall(key: string): Promise<Record<string, unknown> | string[] | null>;
  lpush(key: string, ...elements: string[]): Promise<number>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
  set(key: string, value: string, opts: { ex: number; nx: true } | { ex: number }): Promise<unknown>;
  getdel(key: string): Promise<unknown>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<0 | 1>;
}

let redis: Redis | undefined;

export function getStore(): KeyValueStore {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new HttpError(
      "Registrations are not configured: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN on the server.",
      503,
    );
  }
  redis ??= new Redis({ url, token, automaticDeserialization: false });
  return redis;
}

export type RegistrationStatus = "pending" | "verified" | "batched";

export interface Registration {
  id: string;
  promoter: Address;
  displayName: string;
  createdAt: number;
  status: RegistrationStatus;
  epoch?: number;
}

const regKey = (campaignId: bigint) => `reg:${campaignId}`;

/** Trims and checks a display name: 1 to 40 printable characters. */
export function cleanDisplayName(input: unknown): string {
  const name = typeof input === "string" ? input.trim() : "";
  if (name.length < 1 || name.length > 40) throw new HttpError("Use a display name of 1 to 40 characters.", 400);
  if (/[\p{Cc}\p{Cf}]/u.test(name)) throw new HttpError("The display name contains unsupported characters.", 400);
  return name;
}

export async function createRegistration(
  store: KeyValueStore,
  campaignId: bigint,
  promoter: Address,
  displayName: string,
  now: number,
): Promise<Registration> {
  const registration: Registration = { id: randomUUID(), promoter, displayName, createdAt: now, status: "pending" };
  await store.hset(regKey(campaignId), { [registration.id]: JSON.stringify(registration) });
  return registration;
}

export async function listRegistrations(store: KeyValueStore, campaignId: bigint): Promise<Registration[]> {
  const raw = (await store.hgetall(regKey(campaignId))) ?? {};
  // With automaticDeserialization disabled, Upstash returns alternating field IDs and JSON strings.
  if (Array.isArray(raw) && raw.length % 2 !== 0) {
    throw new HttpError("Redis returned an incomplete registration. Reload the list and try again.", 502);
  }
  const values = Array.isArray(raw) ? raw.filter((_, index) => index % 2 === 1) : Object.values(raw);
  return values
    .map((value) => JSON.parse(String(value)) as Registration)
    .sort((a, b) => a.createdAt - b.createdAt);
}

async function transition(
  store: KeyValueStore,
  campaignId: bigint,
  ids: readonly string[],
  from: RegistrationStatus,
  apply: (r: Registration) => Registration,
): Promise<Registration[]> {
  if (ids.length === 0) throw new HttpError("Select at least one registration.", 400);
  const all = await listRegistrations(store, campaignId);
  const byId = new Map(all.map((r) => [r.id, r]));
  const updates: Record<string, string> = {};
  for (const id of new Set(ids)) {
    const current = byId.get(id);
    if (!current) throw new HttpError(`Registration ${id} does not exist in this campaign.`, 400);
    if (current.status !== from) {
      throw new HttpError(`Registration ${id} is ${current.status}, not ${from}.`, 409);
    }
    const next = apply(current);
    byId.set(id, next);
    updates[id] = JSON.stringify(next);
  }
  await store.hset(regKey(campaignId), updates);
  return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
}

/** pending → verified. */
export function verifyRegistrations(store: KeyValueStore, campaignId: bigint, ids: readonly string[]) {
  return transition(store, campaignId, ids, "pending", (r) => ({ ...r, status: "verified" }));
}

/** verified → batched, once per epoch: a second call for the same epoch is rejected. */
export async function markBatched(store: KeyValueStore, campaignId: bigint, ids: readonly string[], epoch: number) {
  const all = await listRegistrations(store, campaignId);
  const notVerified = ids.filter((id) => all.find((r) => r.id === id)?.status !== "verified");
  if (notVerified.length > 0) {
    throw new HttpError(`These registrations are not waiting for a batch: ${notVerified.join(", ")}.`, 409);
  }
  const claimed = await store.set(`batch:${campaignId}:${epoch}`, "1", { ex: 60 * 60 * 24 * 365, nx: true });
  if (claimed === null) throw new HttpError(`Epoch ${epoch} has already been recorded.`, 409);
  return transition(store, campaignId, ids, "verified", (r) => ({ ...r, status: "batched", epoch }));
}

/**
 * One-time nonce for a verifier signature, valid for 10 minutes (BLUEPRINT 8.1). Issuing a new
 * nonce replaces the previous one for that address.
 */
export async function issueNonce(store: KeyValueStore, address: Address): Promise<string> {
  const nonce = randomBytes(16).toString("hex");
  await store.set(`nonce:${address.toLowerCase()}`, nonce, { ex: 600 });
  return nonce;
}

/** True once per issued nonce; the nonce is deleted whether or not it matches. */
export async function consumeNonce(store: KeyValueStore, address: Address, nonce: string): Promise<boolean> {
  const stored = await store.getdel(`nonce:${address.toLowerCase()}`);
  return typeof stored === "string" && stored === nonce;
}

/** Appends to the public log once per transaction. Returns false for a transaction already logged. */
export async function appendActivity(store: KeyValueStore, campaignId: bigint, activity: Activity): Promise<boolean> {
  const first = await store.set(`activity-seen:${campaignId}:${activity.txHash.toLowerCase()}`, "1", {
    ex: 60 * 60 * 24 * 365,
    nx: true,
  });
  if (first === null) return false;
  await store.lpush(`activity:${campaignId}`, JSON.stringify(activity));
  return true;
}

/** Newest first, at most 200 entries. */
export async function listActivity(store: KeyValueStore, campaignId: bigint): Promise<Activity[]> {
  const raw = await store.lrange(`activity:${campaignId}`, 0, 199);
  return raw.map((value) => JSON.parse(value) as Activity);
}

/** Fixed-window rate limit. Returns false once `limit` requests arrived in the current window. */
export async function allowRequest(
  store: KeyValueStore,
  scope: string,
  client: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const key = `rl:${scope}:${client}`;
  const count = await store.incr(key);
  if (count === 1) await store.expire(key, windowSeconds);
  return count <= limit;
}
