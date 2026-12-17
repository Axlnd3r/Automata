"use client";

import { useEncrypt } from "@zama-fhe/react-sdk";
import { useState } from "react";
import type { Hex } from "viem";
import { useReadContract, useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { planBatch } from "@/lib/aggregate";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";
import type { Registration } from "@/lib/registrations";
import { useTxAction } from "@/lib/useTxAction";
import { useVerifierApi } from "@/lib/useVerifierApi";
import type { TabProps } from "./CampaignManager";

interface PendingMark {
  ids: string[];
  epoch: number;
  txHash: Hex;
}

export function VerifierTab({ id, campaign, promoters, account, now }: TabProps) {
  const api = useVerifierApi(id, account);
  const encrypt = useEncrypt();
  const { mutateAsync: writeContract } = useWriteContract();
  const action = useTxAction();
  const maxPerEpoch = useReadContract({
    address: VAULT,
    abi: commissionVaultAbi,
    functionName: "MAX_REFERRALS_PER_EPOCH",
  }).data;
  const [registrations, setRegistrations] = useState<Registration[]>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [pendingMark, setPendingMark] = useState<PendingMark>();
  const [submittedEpoch, setSubmittedEpoch] = useState<number>();

  if (campaign.verifier !== account) {
    return <p className="text-sm text-muted">Only the verifier ({shortHex(campaign.verifier)}) can record referrals.</p>;
  }

  async function call(label: string, task: () => Promise<Registration[]>): Promise<boolean> {
    setBusy(label);
    setError(undefined);
    try {
      setRegistrations(await task());
      setSelected(new Set());
      return true;
    } catch (e) {
      setError(describeError(e, `${label} failed.`));
      return false;
    } finally {
      setBusy(undefined);
    }
  }

  const pending = registrations?.filter((r) => r.status === "pending") ?? [];
  const verified = registrations?.filter((r) => r.status === "verified") ?? [];
  const batched = registrations?.filter((r) => r.status === "batched") ?? [];
  const plan = maxPerEpoch === undefined ? undefined : planBatch(promoters, verified, Number(maxPerEpoch));
  const epoch = Number(campaign.lastEpoch) + 1;
  const windowClosed = now !== undefined && now > campaign.referralDeadline;

  async function markBatched(mark: PendingMark) {
    setPendingMark(mark);
    if (await call("Marking the batch", () => api.markBatched(mark.ids, mark.epoch, mark.txHash))) {
      setPendingMark(undefined);
    }
  }

  async function sendBatch() {
    if (!plan || plan.includedIds.length === 0) return;
    const ids = plan.includedIds;
    // Refetching lastEpoch advances the form while the previous receipt is still visible.
    setSubmittedEpoch(epoch);
    const receipt = await action.run(async (steps) => {
      steps.encrypting();
      // The whole vector is one encrypted input bound to the vault and the verifier (BLUEPRINT 8.3).
      const { encryptedValues, inputProof } = await encrypt.mutateAsync({
        values: plan.counts.map((count) => ({ type: "euint32", value: BigInt(count) })),
        contractAddress: VAULT,
        userAddress: account,
      });
      steps.awaitingSignature();
      return writeContract({
        address: VAULT,
        abi: commissionVaultAbi,
        functionName: "recordBatch",
        args: [id, BigInt(epoch), [...encryptedValues], inputProof],
        chainId: SUPPORTED_CHAIN_ID,
      });
    }, { log: { kind: "recordBatch", campaignId: id } });
    if (receipt) await markBatched({ ids, epoch, txHash: receipt.transactionHash });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn" disabled={!!busy} onClick={() => void call("Loading", api.list)}>
          {registrations ? "Reload registrations" : "Load registrations"}
        </button>
        <span className="text-xs text-muted">Each request asks your wallet to sign a message. No transaction.</span>
      </div>
      {busy && <p className="text-sm text-muted">{busy}… check your wallet.</p>}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {pendingMark && !busy && (
        <div className="card text-sm">
          <p>
            The batch for epoch {pendingMark.epoch} is onchain, but the registrations are not marked yet. Retry so they
            are not counted twice.
          </p>
          <button type="button" className="btn mt-2" onClick={() => void markBatched(pendingMark)}>
            Retry marking as batched
          </button>
        </div>
      )}

      {registrations && (
        <>
          <section className="card flex flex-col gap-2">
            <h2 className="font-medium">1. Verify signups ({pending.length} pending)</h2>
            {pending.length === 0 ? (
              <p className="text-sm text-muted">Nothing waiting for verification.</p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {pending.map((r) => (
                  <li key={r.id}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(r.id);
                          else next.delete(r.id);
                          setSelected(next);
                        }}
                      />
                      <span>{r.displayName}</span>
                      <span className="font-mono text-xs text-muted">via {shortHex(r.promoter)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="btn w-fit"
              disabled={selected.size === 0 || !!busy}
              onClick={() => void call("Verifying", () => api.verify([...selected]))}
            >
              Verify selected ({selected.size})
            </button>
          </section>

          <section className="card flex flex-col gap-2">
            <h2 className="font-medium">2. Send batch for epoch {epoch}</h2>
            <p className="text-xs text-muted">
              Only you see these counts. They are encrypted in your browser as one input before they leave it, and
              every promoter gets a value, so the transaction does not show who earned.
            </p>
            {plan && (
              <table className="text-sm">
                <tbody>
                  {promoters.map((p, i) => (
                    <tr key={p}>
                      <td className="font-mono text-xs">{shortHex(p)}</td>
                      <td className="text-right tabular-nums">{plan.counts[i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {plan && plan.deferredIds.length > 0 && (
              <p className="text-xs text-warning">
                {plan.deferredIds.length} verified signups wait for the next epoch (cap {maxPerEpoch?.toString()} per
                promoter per epoch, or the promoter is not in this campaign).
              </p>
            )}
            {windowClosed ? (
              <p className="text-sm text-muted">The referral window has closed, so no more batches can be sent.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!plan || plan.includedIds.length === 0 || action.busy || !!busy || !!pendingMark}
                  onClick={() => void sendBatch()}
                >
                  Encrypt and send batch ({plan?.includedIds.length ?? 0} signups)
                </button>
                <ActionStatus
                  state={action.state}
                  doneMessage={submittedEpoch === undefined ? "Batch recorded." : `Epoch ${submittedEpoch} recorded.`}
                />
              </div>
            )}
          </section>

          <p className="text-sm text-muted">
            {batched.length} signups already counted in earlier batches.
          </p>
        </>
      )}
    </div>
  );
}
