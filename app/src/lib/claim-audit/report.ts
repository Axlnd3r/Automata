import { bscTestnet } from "@zama-fhe/sdk/chains";
import { isHash, type Abi, type Hex } from "viem";
import type { Activity } from "../activity";
import { getJson } from "../api";
import { TOKEN, VAULT } from "../contracts";
import executorEvents from "./executor-events.json";
import { collect } from "./rpc";
import archive from "./snapshot.json";
import { check, type Evidence } from "./trace";
import { testBudgetLink, verify } from "./verify";

const pin = archive.context;

const scope =
  "Only the listed receipts and encrypted handles are checked. A match cannot tell you whether any tokens moved, how much was paid, or whether registrations were valid.";

function replay(id: string, evidence: Evidence, source: "saved" | "live", history: string) {
  const { block, blockHash, rows, states } = evidence;
  check(
    states.length === 1 && states[0].id === id && rows.every((r) => r.id === id),
    "The receipts do not belong to this campaign. Check the activity log.",
  );
  const claims = verify(evidence, pin);
  // Keep wallet state, query caches and raw RPC responses out of the export.
  const summary = {
    campaignId: id,
    chain: pin.chain,
    vault: pin.vault,
    token: pin.token,
    runtime: pin.runtime,
    source,
    block,
    blockHash,
    history,
    scope,
    operations: rows.reduce((sum, row) => sum + row.ops.length, 0),
    finalHandles: 3 + 3 * states[0].members.length,
    receipts: rows.map(({ kind, hash, block }) => ({ kind, hash, block })),
    claims,
  };
  return { summary, testDebit: (index: number) => testBudgetLink(evidence, pin, claims[index]) };
}

export type ClaimReport = ReturnType<typeof replay>;

export function hasSnapshot(id: string) {
  return pin.vault === VAULT && pin.token === TOKEN && archive.states.some((s) => s.id === id);
}

export async function inspectCampaign(id: string, live: boolean): Promise<ClaimReport> {
  check(
    pin.vault === VAULT && pin.token === TOKEN && pin.chain === bscTestnet.id,
    "This deployment differs from the documented vault. Check the app configuration.",
  );
  const rows = archive.rows.filter((r) => r.id === id);
  if (!live && rows.length) {
    const states = archive.states.filter((s) => s.id === id);
    return replay(
      id,
      { ...archive, rows, states },
      "saved",
      "Saved public records only. Check on BSC to compare them with recent vault state.",
    );
  }

  const hashes = new Set<Hex>(rows.map((r) => r.hash));
  let activity: Activity[] = [];
  let history = rows.length ? "Documented receipts and the app activity log." : "App activity log only.";
  try {
    ({ activity } = await getJson<{ activity: Activity[] }>(`/api/activity?campaignId=${id}`));
  } catch (error) {
    if (!rows.length) throw new Error("The activity log is unavailable. Restore the log and retry.", { cause: error });
    history = "Activity log unavailable. Only the documented receipts were checked.";
  }
  for (const item of activity) {
    // Shielding is an independent token action with no vault transition.
    if (item.kind === "shield") continue;
    check(isHash(item.txHash), "Invalid transaction hash. Check the activity log.");
    hashes.add(item.txHash.toLowerCase() as Hex);
  }
  check(
    rows.length > 0 || activity.some((a) => a.kind === "claim"),
    "No claim is listed for this campaign. Check the log after a claim is recorded.",
  );
  check(
    rows.length > 0 || activity.some((a) => a.kind === "createCampaign"),
    "Campaign creation is missing. Restore the complete activity log and retry.",
  );
  check(
    !activity.some((a) => a.kind === "withdrawRemaining"),
    "This replay does not cover withdrawals. Review the transactions on BscScan.",
  );

  const evidence = await collect(
    {
      context: pin,
      executorAbi: executorEvents as Abi,
      url: process.env.NEXT_PUBLIC_BSC_RPC_URL || bscTestnet.network,
    },
    [...hashes],
  );
  check(
    evidence.rows.length === hashes.size && evidence.rows.every((r) => hashes.has(r.hash)),
    "Some receipts are missing or unrelated. Check the campaign history.",
  );
  return replay(id, evidence, "live", history);
}
