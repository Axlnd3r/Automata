import { describe, expect, it } from "vitest";
import type { Address } from "viem";
import { planBatch } from "./aggregate";

const A = "0x00000000000000000000000000000000000000aA" as Address;
const B = "0x00000000000000000000000000000000000000bB" as Address;
const C = "0x00000000000000000000000000000000000000cC" as Address;

const reg = (id: string, promoter: Address, createdAt: number) => ({ id, promoter, createdAt });

describe("planBatch", () => {
  it.each([999, 1000, 1001, 1500, 10000])("enforces the server limit before encrypting %i signups", (size) => {
    const roster = Array.from({ length: 20 }, (_, i) => ("0x" + String(i + 1).padStart(40, "0")) as Address);
    const rows = Array.from({ length: size }, (_, i) => reg(String(i), roster[i % 20], i));
    const plan = planBatch(roster, rows, 500);
    expect(plan.includedIds).toEqual(rows.slice(0, 1000).map((r) => r.id));
    expect(plan.deferredIds).toEqual(rows.slice(1000).map((r) => r.id));
    expect(plan.counts.reduce((a, b) => a + b, 0)).toBe(Math.min(1000, size));
  });

  it("counts per promoter in contract order, with zero for promoters without signups", () => {
    const plan = planBatch([A, B, C], [reg("1", C, 1), reg("2", A, 2), reg("3", C, 3)], 500);
    expect(plan.counts).toEqual([1, 0, 2]);
    expect(plan.includedIds).toEqual(["1", "2", "3"]);
    expect(plan.deferredIds).toEqual([]);
  });

  it("matches promoter addresses regardless of letter case", () => {
    const plan = planBatch([A], [reg("1", A.toLowerCase() as Address, 1)], 500);
    expect(plan.counts).toEqual([1]);
  });

  it("caps each promoter per epoch and defers the newest extra signups", () => {
    const plan = planBatch([A, B], [reg("3", A, 3), reg("1", A, 1), reg("2", A, 2), reg("4", B, 4)], 2);
    expect(plan.counts).toEqual([2, 1]);
    expect(plan.includedIds).toEqual(["1", "2", "4"]);
    expect(plan.deferredIds).toEqual(["3"]);
  });

  it("defers signups for an address that is not a promoter", () => {
    const plan = planBatch([A], [reg("1", B, 1)], 500);
    expect(plan.counts).toEqual([0]);
    expect(plan.deferredIds).toEqual(["1"]);
  });

  it("returns all zeros when nothing is verified", () => {
    expect(planBatch([A, B], [], 500)).toEqual({ counts: [0, 0], includedIds: [], deferredIds: [] });
  });
});
