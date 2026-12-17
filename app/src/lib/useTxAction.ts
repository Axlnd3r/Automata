"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Hex, TransactionReceipt } from "viem";
import { usePublicClient } from "wagmi";
import { logActivity, type ActivityKind } from "./activity";
import { describeError } from "./errors";

/** BLUEPRINT 7.4. Waiting for decryption is shown by EncryptedValue after the handle is re-read. */
export type ActionState =
  | { phase: "idle" }
  | { phase: "encrypting" }
  | { phase: "awaiting-signature" }
  | { phase: "pending-tx"; hash: Hex }
  | { phase: "done"; hash: Hex; note?: string }
  | { phase: "error"; message: string; hash?: Hex };

export interface ActionSteps {
  encrypting: () => void;
  awaitingSignature: () => void;
}

export interface RunOptions {
  /** Adds the mined transaction to the campaign's public activity log. */
  log?: { kind: ActivityKind; campaignId: bigint | ((receipt: TransactionReceipt) => bigint | undefined) };
  onConfirmed?: (receipt: TransactionReceipt) => void | Promise<void>;
}

/**
 * Runs one write: `task` encrypts if needed and returns the transaction hash. The hook waits
 * for a successful receipt, then refetches every contract read so new handles appear.
 */
export function useTxAction() {
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();
  const [state, setState] = useState<ActionState>({ phase: "idle" });

  async function run(
    task: (steps: ActionSteps) => Promise<Hex>,
    options: RunOptions = {},
  ): Promise<TransactionReceipt | undefined> {
    let hash: Hex | undefined;
    let receipt: TransactionReceipt;
    try {
      if (!publicClient) throw new Error("No connection to BSC testnet. Check your network and reload.");
      hash = await task({
        encrypting: () => setState({ phase: "encrypting" }),
        awaitingSignature: () => setState({ phase: "awaiting-signature" }),
      });
      setState({ phase: "pending-tx", hash });
      receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") {
        throw new Error("The transaction was mined but reverted. Nothing changed onchain.");
      }
    } catch (error) {
      setState({ phase: "error", message: describeError(error, "The action failed."), hash });
      return undefined;
    }

    // The transaction succeeded; failures after this point are reported without undoing it.
    let note: string | undefined;
    if (options.log) {
      const { kind, campaignId } = options.log;
      const id = typeof campaignId === "function" ? campaignId(receipt) : campaignId;
      try {
        if (id !== undefined) await logActivity(id, kind, receipt.transactionHash);
      } catch (error) {
        note = `Saved onchain, but the public activity log was not updated: ${describeError(error, "unknown error")}`;
      }
    }
    setState({ phase: "done", hash: receipt.transactionHash, note });
    await queryClient.invalidateQueries();
    await options.onConfirmed?.(receipt);
    return receipt;
  }

  const busy = state.phase === "encrypting" || state.phase === "awaiting-signature" || state.phase === "pending-tx";
  return { state, run, busy, reset: () => setState({ phase: "idle" }) };
}
