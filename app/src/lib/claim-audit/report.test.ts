import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zeroAddress, zeroHash } from "viem";
import type { Activity } from "../activity";
import { TOKEN } from "../contracts";
import { inspectCampaign } from "./report";
import { collect } from "./rpc";
import data from "./snapshot.json";
import type { Evidence } from "./trace";

vi.mock("./rpc", () => ({ collect: vi.fn() }));
vi.mock("../contracts", async () => {
  const { context } = (await import("./snapshot.json")).default;
  return { VAULT: context.vault, TOKEN: context.token };
});

const fetchLog = vi.fn<typeof fetch>();
function campaign(id: string): Evidence {
  return structuredClone({
    ...data,
    rows: data.rows.filter((row) => row.id === id),
    states: data.states.filter((s) => s.id === id),
  });
}
const capture = campaign("4");
const claim = capture.rows.find((r) => r.kind === "Claimed")!;
function log(activity: Pick<Activity, "kind" | "txHash">[]) {
  fetchLog.mockResolvedValueOnce(Response.json({ activity }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchLog);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Claim Inspector", () => {
  it.each(["1", "3", "4"])("replays only campaign %s offline and tests the budget rule on a copy", async (id) => {
    const { summary, testDebit } = await inspectCampaign(id, false);
    expect(summary.campaignId).toBe(id);
    expect(summary.source).toBe("saved");
    expect(summary.receipts.map((r) => r.hash)).toEqual(campaign(id).rows.map((r) => r.hash));
    expect(summary.claims.map((c) => c.id)).toEqual([id]);
    const original = JSON.stringify(summary);
    expect(original).not.toMatch(/inputProof|displayName|plaintext|permit|cUSDCMock/i);
    testDebit(0);
    expect(JSON.stringify((await inspectCampaign(id, false)).summary)).toBe(original);
    expect(fetchLog).not.toHaveBeenCalled();
    expect(collect).not.toHaveBeenCalled();
  });

  it("refuses to use another deployment's archive", async () => {
    const contracts = await import("../contracts");
    const spy = vi.spyOn(contracts, "TOKEN", "get").mockReturnValue(zeroAddress);
    try {
      await expect(inspectCampaign("4", false)).rejects.toThrow(/deployment/);
    } finally {
      spy.mockRestore();
    }
    expect(TOKEN).toBe(data.context.token);
  });

  it("rechecks the exact union of vault hashes and excludes shielding", async () => {
    log([
      { kind: "claim", txHash: claim.hash },
      { kind: "shield", txHash: zeroHash },
      { kind: "fund", txHash: data.rows[0].hash },
    ]);
    vi.mocked(collect).mockResolvedValueOnce(capture);
    await expect(inspectCampaign("4", true)).rejects.toThrow(/missing or unrelated/);
    expect(collect).toHaveBeenCalledWith(expect.objectContaining({ context: data.context }), [
      ...capture.rows.map((r) => r.hash),
      data.rows[0].hash,
    ]);
  });

  it("labels a fresh RPC check using only archived transaction hashes when Redis is unavailable", async () => {
    fetchLog.mockRejectedValueOnce(new Error("Service unavailable"));
    vi.mocked(collect).mockResolvedValueOnce({ ...capture, block: capture.block + 1 });
    const { summary } = await inspectCampaign("4", true);
    expect(summary).toMatchObject({ source: "live", block: capture.block + 1, operations: 60, finalHandles: 12 });
    expect(summary.history).toMatch(/unavailable/);
  });

  it("replays a second claim from the preceding balances and exports both in chain order", async () => {
    const current = campaign("4");
    const state = current.states[0];
    const member = state.members.find((m) => m.address === claim.sender)!;
    // Synthetic follow-up on the same roster. Carry the first claim's output handles into the next claim.
    const next = structuredClone(claim);
    next.hash = data.rows[0].hash;
    next.block++;
    next.ops[0].args.ct = next.ops[13].args.ifFalse = member.pending;
    next.ops[2].args.rhs = next.ops[15].args.lhs = state.budget;
    next.ops[14].args.lhs = member.paidTo;
    next.ops[16].args.lhs = state.paid;
    current.rows.push(next);
    log([
      { kind: "claim", txHash: next.hash },
      { kind: "claim", txHash: claim.hash },
    ]);
    vi.mocked(collect).mockResolvedValueOnce(current);
    const { summary, testDebit } = await inspectCampaign("4", true);
    expect(summary.claims.map((c) => c.hash)).toEqual([claim.hash, next.hash]);
    expect(summary.claims[1].pending).toBe(summary.claims[0].pendingAfter);
    testDebit(1);
  });

  it("uses only the activity log for a campaign outside the archive", async () => {
    const current = campaign("4");
    current.states[0].id = "5";
    for (const row of current.rows) row.id = row.fields.id = "5";
    const actions = ["createCampaign", "addPromoters", "fund", "recordBatch", "grantAuditor", "claim"] as const;
    log(current.rows.map((r, i) => ({ kind: actions[i], txHash: r.hash })));
    vi.mocked(collect).mockResolvedValueOnce(current);
    const { summary } = await inspectCampaign("5", false);
    expect(fetchLog).toHaveBeenCalledWith("/api/activity?campaignId=5", expect.anything());
    expect(summary).toMatchObject({ campaignId: "5", source: "live", history: "App activity log only." });
  });

  it("distinguishes empty, missing, incomplete and unsupported histories before reading the RPC", async () => {
    log([]);
    await expect(inspectCampaign("2", false)).rejects.toThrow(/No claim is listed/);
    fetchLog.mockRejectedValueOnce(new Error("offline"));
    await expect(inspectCampaign("2", true)).rejects.toThrow(/unavailable/);
    log([{ kind: "claim", txHash: claim.hash }]);
    await expect(inspectCampaign("2", true)).rejects.toThrow(/creation is missing/);
    log([{ kind: "withdrawRemaining", txHash: zeroHash }]);
    await expect(inspectCampaign("4", true)).rejects.toThrow(/withdrawals/);
    expect(collect).not.toHaveBeenCalled();
  });

  it("rejects a different campaign even if the receipts and operations are consistent", async () => {
    log([]);
    const wrong = campaign("4");
    wrong.states[0].id = "1";
    for (const row of wrong.rows) row.id = row.fields.id = "1";
    vi.mocked(collect).mockResolvedValueOnce(wrong);
    await expect(inspectCampaign("4", true)).rejects.toThrow(/belong/);
  });

  it("never silently substitutes archived results for an RPC failure or changed handles", async () => {
    log([]);
    vi.mocked(collect).mockRejectedValueOnce(new Error("offline"));
    await expect(inspectCampaign("4", true)).rejects.toThrow("offline");
    log([]);
    const changed = campaign("4");
    changed.states[0].budget = zeroHash;
    vi.mocked(collect).mockResolvedValueOnce(changed);
    await expect(inspectCampaign("4", true)).rejects.toThrow(/snapshot mismatch/);
  });
});
