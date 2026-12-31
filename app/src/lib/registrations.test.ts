import { afterEach, describe, expect, it, vi } from "vitest";
import type { Address, Hex } from "viem";
import { HttpError } from "./http";
import { memoryStore } from "./memoryStore.test-helper";
import { allowRequest } from "./redis";
import {
  appendActivity,
  cleanDisplayName,
  consumeNonce,
  createRegistration,
  issueNonce,
  listActivity,
  listRegistrations,
  markBatched,
  reserveBatch,
  verifyRegistrations,
} from "./registrations";

const A = "0x00000000000000000000000000000000000000aA" as Address;
const ID = 1n;
const TX: Hex = `0x${"11".repeat(32)}`;
const CALL: Hex = `0x${"22".repeat(32)}`;

async function seed(count: number) {
  const store = memoryStore();
  const regs = [];
  for (let i = 0; i < count; i++) regs.push(await createRegistration(store, ID, A, `Guest ${i}`, 1_000 + i));
  return { store, ids: regs.map((r) => r.id) };
}

describe("registration lifecycle", () => {
  it("reads raw Upstash HGETALL pairs without parsing IDs as registration JSON", async () => {
    const { store } = await seed(2);
    const expected = await listRegistrations(store, ID);
    const pairs = expected.slice().reverse().flatMap((reg) => [reg.id, JSON.stringify(reg)]);
    await expect(listRegistrations({ ...store, hgetall: async () => pairs }, ID)).resolves.toEqual(expected);
    await expect(listRegistrations({ ...store, hgetall: async () => [] }, ID)).resolves.toEqual([]);
  });

  it("rejects incomplete raw registration pairs", async () => {
    const store = { ...memoryStore(), hgetall: async () => ["unpaired-id"] };
    await expect(listRegistrations(store, ID)).rejects.toMatchObject({ status: 502 });
  });

  it("creates pending registrations without personal data beyond the display name", async () => {
    const { store } = await seed(1);
    const [reg] = await listRegistrations(store, ID);
    expect(reg.status).toBe("pending");
    expect(Object.keys(reg).sort()).toEqual(["createdAt", "displayName", "id", "promoter", "status"]);
  });

  it("moves pending to verified to batched with the epoch", async () => {
    const { store, ids } = await seed(2);
    await verifyRegistrations(store, ID, ids);
    await reserveBatch(store, ID, ids, 1, CALL);
    const batched = await markBatched(store, ID, ids, 1, TX, CALL);
    expect(batched.map((r) => [r.status, r.epoch])).toEqual([
      ["batched", 1],
      ["batched", 1],
    ]);
  });

  it("rejects verifying a registration twice", async () => {
    const { store, ids } = await seed(1);
    await verifyRegistrations(store, ID, ids);
    await expect(verifyRegistrations(store, ID, ids)).rejects.toMatchObject({ status: 409 });
  });

  it("puts a registration in only one batch", async () => {
    const { store, ids } = await seed(2);
    await verifyRegistrations(store, ID, ids);
    await reserveBatch(store, ID, [ids[0]], 1, CALL);
    await markBatched(store, ID, [ids[0]], 1, TX, CALL);
    await expect(markBatched(store, ID, [ids[0]], 2, TX, CALL)).rejects.toMatchObject({ status: 409 });
  });

  it("rejects recording the same epoch twice", async () => {
    const { store, ids } = await seed(2);
    await verifyRegistrations(store, ID, ids);
    await reserveBatch(store, ID, [ids[0]], 1, CALL);
    await markBatched(store, ID, [ids[0]], 1, TX, CALL);
    await expect(markBatched(store, ID, [ids[1]], 1, TX, CALL)).rejects.toThrow("Epoch 1 has already been recorded.");
  });

  it("rejects batching pending registrations and unknown IDs", async () => {
    const { store, ids } = await seed(1);
    await expect(markBatched(store, ID, ids, 1, TX, CALL)).rejects.toBeInstanceOf(HttpError);
    await expect(verifyRegistrations(store, ID, ["missing"])).rejects.toThrow("does not exist");
  });

  it("keeps campaigns separate", async () => {
    const { store } = await seed(1);
    expect(await listRegistrations(store, 2n)).toEqual([]);
  });
});

describe("cleanDisplayName", () => {
  it("trims and accepts 1 to 40 characters", () => {
    expect(cleanDisplayName("  Rina ")).toBe("Rina");
  });

  it("rejects empty, too long, non-string and control characters", () => {
    for (const input of ["", "   ", "x".repeat(41), 42, "a\u0000b", "a‮b"]) {
      expect(() => cleanDisplayName(input)).toThrow(HttpError);
    }
  });
});

describe("nonces", () => {
  it("accepts a nonce once", async () => {
    const store = memoryStore();
    const nonce = await issueNonce(store, A);
    expect(nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(await consumeNonce(store, A, nonce)).toBe(true);
    expect(await consumeNonce(store, A, nonce)).toBe(false);
  });

  it("deletes the nonce after a wrong guess", async () => {
    const store = memoryStore();
    const nonce = await issueNonce(store, A);
    expect(await consumeNonce(store, A, "0".repeat(32))).toBe(false);
    expect(await consumeNonce(store, A, nonce)).toBe(false);
  });
});

describe("activity log", () => {
  it("logs each transaction once, newest first", async () => {
    const store = memoryStore();
    const tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hex;
    expect(await appendActivity(store, ID, { kind: "createCampaign", txHash: tx(1), at: 1 })).toBe(true);
    expect(await appendActivity(store, ID, { kind: "fund", txHash: tx(2), at: 2 })).toBe(true);
    expect(await appendActivity(store, ID, { kind: "fund", txHash: tx(2), at: 2 })).toBe(false);
    expect((await listActivity(store, ID)).map((a) => a.kind)).toEqual(["fund", "createCampaign"]);
  });
});

describe("allowRequest", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ["register", 10, 600],
    ["nonce", 30, 60],
    ["activity", 30, 60],
  ] as const)("allows up to the %s limit in a window", async (scope, limit, seconds) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(0);
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
    const counts = new Map<string, number>();
    vi.stubGlobal("fetch", async (_url: string, { body }: RequestInit) => {
      const [[command, , keyCount, key, cap, duration, step]] = JSON.parse(String(body));
      expect([command, keyCount, cap, duration, step]).toEqual(["eval", 1, limit, seconds * 1000, 1]);
      expect(key).toMatch(new RegExp("^rl:" + scope + ":"));
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return Response.json([{ result: [count, cap] }]);
    });
    for (let i = 0; i < limit; i++) expect(await allowRequest(scope, "1.2.3.4")).toBe(true);
    expect(await allowRequest(scope, "1.2.3.4")).toBe(false);
    expect(await allowRequest(scope, "1.2.3.5")).toBe(true);
    vi.setSystemTime(seconds * 1000);
    expect(await allowRequest(scope, "1.2.3.4")).toBe(true);
  });
});
