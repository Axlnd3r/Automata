import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import {
  createPublicClient,
  getAddress,
  http,
  keccak256,
  parseEventLogs,
  TransactionReceiptNotFoundError,
  type Address,
  type Hex,
} from "viem";
import { bscTestnet } from "viem/chains";
import type { ActivityKind } from "./activity";
import { commissionVaultAbi, TOKEN, UNDERLYING, VAULT } from "./contracts";
import { isRevert } from "./errors";
import { HttpError } from "./http";

// Server-only reads used by Route Handlers to check what the browser claims.

const client = createPublicClient({
  chain: bscTestnet,
  transport: http(process.env.NEXT_PUBLIC_BSC_RPC_URL || fheBscTestnet.network),
});

export interface OnchainCampaign {
  organizer: Address;
  verifier: Address;
  referralDeadline: bigint;
  claimDeadline: bigint;
  lastEpoch: bigint;
}

/** The campaign's public fields, or null when the vault reverts with UnknownCampaign. */
export async function readCampaign(id: bigint): Promise<OnchainCampaign | null> {
  try {
    const [organizer, verifier, , , , referralDeadline, claimDeadline, lastEpoch] = await client.readContract({
      address: VAULT,
      abi: commissionVaultAbi,
      functionName: "campaign",
      args: [id],
    });
    return { organizer, verifier, referralDeadline, claimDeadline, lastEpoch };
  } catch (error) {
    if (isRevert(error, "UnknownCampaign")) return null;
    throw error;
  }
}

export function isPromoter(id: bigint, promoter: Address): Promise<boolean> {
  return client.readContract({ address: VAULT, abi: commissionVaultAbi, functionName: "isPromoter", args: [id, promoter] });
}

/** Timestamp of the latest block: the clock the contract's deadlines are checked against. */
export async function chainTime(): Promise<bigint> {
  return (await client.getBlock()).timestamp;
}

async function successfulReceipt(hash: Hex) {
  try {
    const receipt = await client.getTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new HttpError("That transaction reverted.", 400);
    return receipt;
  } catch (error) {
    if (error instanceof TransactionReceiptNotFoundError) {
      throw new HttpError("That transaction is not mined yet. Try again in a few seconds.", 409);
    }
    throw error;
  }
}

const EVENT_FOR_KIND = {
  createCampaign: "CampaignCreated",
  addPromoters: "PromotersAdded",
  fund: "Funded",
  recordBatch: "BatchRecorded",
  claim: "Claimed",
  grantAuditor: "AuditorGranted",
  withdrawRemaining: "RemainderWithdrawn",
} as const;

function vaultEvents(logs: Parameters<typeof parseEventLogs>[0]["logs"]) {
  return parseEventLogs({
    abi: commissionVaultAbi,
    logs: logs.filter((log) => getAddress(log.address) === VAULT),
  });
}

/**
 * Checks that `hash` is a successful transaction of `kind` for this campaign and returns its block
 * time. Vault actions must emit the matching vault event for the campaign ID; a shield must be a
 * call to cUSDCMock sent by the campaign organizer.
 */
export async function checkActivityTx(
  campaignId: bigint,
  kind: ActivityKind,
  hash: Hex,
  organizer: Address,
): Promise<number> {
  const receipt = await successfulReceipt(hash);
  const to = receipt.to ? getAddress(receipt.to) : undefined;
  if (kind === "shield") {
    // The SDK shields through the wrapper, or in one transaction through the underlying when it supports ERC-1363.
    if ((to !== TOKEN && to !== UNDERLYING) || getAddress(receipt.from) !== organizer) {
      throw new HttpError("That transaction is not a shield by this campaign's organizer.", 400);
    }
  } else {
    const expectedTo = kind === "fund" ? TOKEN : VAULT;
    const eventName = EVENT_FOR_KIND[kind];
    const matches = vaultEvents(receipt.logs).some((e) => e.eventName === eventName && e.args.id === campaignId);
    if (to !== expectedTo || !matches) {
      throw new HttpError(`That transaction did not emit ${eventName} for campaign ${campaignId}.`, 400);
    }
  }
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  return Number(block.timestamp);
}

/** Checks that `hash` recorded `epoch` for this campaign (BLUEPRINT 8.2). */
export async function checkBatchTx(campaignId: bigint, epoch: number, hash: Hex, verifier: Address): Promise<Hex> {
  const receipt = await successfulReceipt(hash);
  if (!receipt.to || getAddress(receipt.to) !== VAULT || getAddress(receipt.from) !== verifier) {
    throw new HttpError("Use the batch transaction sent by this verifier to the vault.", 400);
  }
  const recorded = vaultEvents(receipt.logs).some(
    (e) => e.eventName === "BatchRecorded" && e.args.id === campaignId && e.args.epoch === BigInt(epoch),
  );
  if (!recorded) throw new HttpError(`That transaction did not record epoch ${epoch} for campaign ${campaignId}.`, 400);
  const tx = await client.getTransaction({ hash });
  if (tx.hash !== receipt.transactionHash || tx.blockHash !== receipt.blockHash) {
    throw new HttpError("The transaction and receipt disagree. Wait for confirmation and retry.", 409);
  }
  return keccak256(tx.input);
}
