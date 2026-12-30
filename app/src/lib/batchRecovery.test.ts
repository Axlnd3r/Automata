import { describe, expect, it } from "vitest";
import { type Address, type Hex, toHex } from "viem";
import { memoryStore } from "./memoryStore.test-helper";
import { createRegistration, verifyRegistrations, markBatched, reserveBatch, registrationSheet } from "./registrations";

const call = toHex(1, { size: 32 });
const tx = toHex(2, { size: 32 });
const alternate = toHex(3, { size: 32 });

async function setup() {
  const store = memoryStore();
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) {
    const r = await createRegistration(store, 1n, "0x0000000000000000000000000000000000000001" as Address, "Guest", i);
    ids.push(r.id);
  }
  await verifyRegistrations(store, 1n, ids);
  const reserve = (list = ids, epoch = 1, digest = call, previous?: Hex) =>
    reserveBatch(store, 1n, list, epoch, digest, previous);
  const finish = (hash = tx, digest = call) => markBatched(store, 1n, ids, 1, hash, digest);
  return { store, ids, reserve, finish };
}

describe("durable verifier batches", () => {
  it("allows only one reservation across two tabs and blocks planning a different epoch", async () => {
    const { store, ids, reserve } = await setup();
    const results = await Promise.allSettled([reserve(), reserve()]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(reserve(ids, 2)).rejects.toMatchObject({ status: 409 });
    expect((await registrationSheet(store, 1n)).reservation).toEqual({ ids, epoch: 1, calls: [call] });
  });

  it("keeps the exact reservation across an interrupted commit and accepts the original receipt", async () => {
    const { store, ids, reserve, finish } = await setup();
    await reserve();
    const unavailable = {
      ...store,
      eval: async () => {
        throw new Error("Interrupted write");
      },
    };
    await expect(markBatched(unavailable, 1n, ids, 1, tx, call)).rejects.toThrow("Interrupted write");
    const before = await registrationSheet(store, 1n);
    expect(before.reservation?.ids).toEqual(ids);
    expect(before.registrations.every((r) => r.status === "verified")).toBe(true);
    await finish();
    const after = await registrationSheet(store, 1n);
    expect(after.reservation).toBeUndefined();
    expect(after.registrations.every((r) => r.status === "batched" && r.epoch === 1)).toBe(true);
    await expect(reserve(ids, 2)).rejects.toMatchObject({ status: 409 });
  });

  it("recovers a lost success response and rejects a conflicting receipt or reordered IDs", async () => {
    const { store, ids, reserve, finish } = await setup();
    await reserve();
    const first = await finish();
    await expect(finish()).resolves.toEqual(first);
    await expect(finish(alternate)).rejects.toMatchObject({ status: 409 });
    await expect(markBatched(store, 1n, [...ids].reverse(), 1, tx, call)).rejects.toMatchObject({ status: 409 });
  });

  it("keeps the first call recoverable after re-encryption of the same epoch and IDs", async () => {
    const { ids, reserve, finish } = await setup();
    await reserve();
    await expect(reserve(ids.slice(1), 1, alternate, call)).rejects.toMatchObject({ status: 409 });
    await expect(reserve(ids, 2, alternate, call)).rejects.toMatchObject({ status: 409 });
    await expect(finish(tx, alternate)).rejects.toMatchObject({ status: 409 });
    await reserve(ids, 1, alternate, call);
    await expect(reserve(ids, 1, tx, call)).rejects.toMatchObject({ status: 409 });
    await finish();
  });

  it("does not undo a committed batch when a stale verifier response arrives late", async () => {
    const store = memoryStore();
    const { id } = await createRegistration(store, 1n, "0x0000000000000000000000000000000000000001", "Guest", 1);
    const delayed = {
      ...store,
      eval: async (script: string, keys: string[], args: string[]) => {
        await verifyRegistrations(store, 1n, [id]);
        await reserveBatch(store, 1n, [id], 1, call);
        await markBatched(store, 1n, [id], 1, tx, call);
        return store.eval(script, keys, args);
      },
    };
    await expect(verifyRegistrations(delayed, 1n, [id])).rejects.toMatchObject({ status: 409 });
    expect((await registrationSheet(store, 1n)).registrations[0]).toMatchObject({ status: "batched", epoch: 1 });
  });

  it("rejects a stale reservation if a disjoint batch finished at the same epoch", async () => {
    const { store, ids, reserve, finish } = await setup();
    await reserve();
    await finish();
    const { id } = await createRegistration(store, 1n, "0x0000000000000000000000000000000000000001", "New", 4);
    await verifyRegistrations(store, 1n, [id]);
    const { id: other } = await createRegistration(store, 1n, "0x0000000000000000000000000000000000000001", "Other", 5);
    await verifyRegistrations(store, 1n, [other]);
    const delayed = {
      ...store,
      eval: async (script: string, keys: string[], args: string[]) => {
        await reserveBatch(store, 1n, [other], 2, call);
        await markBatched(store, 1n, [other], 2, alternate, call);
        return store.eval(script, keys, args);
      },
    };
    await expect(reserveBatch(delayed, 1n, [id], 2, alternate)).rejects.toMatchObject({ status: 409 });
    const sheet = await registrationSheet(store, 1n);
    expect(sheet.reservation).toBeUndefined();
    expect(sheet.registrations.filter((r) => r.status === "batched")).toHaveLength(ids.length + 1);
  });

  it("does not finalize unreserved verified rows", async () => {
    const { finish } = await setup();
    await expect(finish()).rejects.toMatchObject({ status: 409 });
  });
});
