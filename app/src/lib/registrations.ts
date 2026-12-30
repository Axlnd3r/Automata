import { randomBytes, randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { Address } from "viem";
import type { Activity } from "./activity";
import { HttpError } from "./http";

export { listRegistrations, registrationSheet, verifyRegistrations, reserveBatch, markBatched } from "./batchStore";

/** The Redis commands this module uses. Tests pass an in-memory implementation. */
export interface KeyValueStore {
  eval(script: string, keys: string[], args: string[]): Promise<unknown>;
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
