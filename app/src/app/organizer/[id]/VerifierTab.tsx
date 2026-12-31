"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEncrypt } from "@zama-fhe/react-sdk";
import { useLayoutEffect, useState } from "react";
import { encodeFunctionData, isHash, keccak256 } from "viem";
import type { Reservation } from "@/lib/batchStore";
import { useReadContract, useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { MAX_BATCH_IDS, planBatch } from "@/lib/aggregate";
import { ApiError } from "@/lib/api";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";
import type { Registration } from "@/lib/registrations";
import { usePrivateView } from "@/lib/usePrivateView";
import { useTxAction } from "@/lib/useTxAction";
import { useVerifierApi } from "@/lib/useVerifierApi";
import { BatchRecovery } from "./BatchRecovery";
import { PendingSignups } from "./PendingSignups";
import type { TabProps } from "./CampaignManager";

export function VerifierTab(props: TabProps) {
  const { account, key, begin } = usePrivateView(props.id.toString(), props.campaign.verifier);
  if (account !== props.account) return null;
  if (props.campaign.verifier !== account) {
    return <p className="text-sm text-muted">Only the verifier ({shortHex(props.campaign.verifier)}) can record referrals.</p>;
  }
  return <VerifierSession key={key} {...props} begin={begin} />;
}

type SessionProps = TabProps & { begin: () => AbortSignal };

function VerifierSession(props: SessionProps) {
  // Refresh the shared campaign reads after a receipt, but keep plaintext mutation inputs local.
  const action = useTxAction();
  const [client] = useState(() => new QueryClient());
  useLayoutEffect(() => () => client.clear(), [client]);
  return (
    <QueryClientProvider client={client}>
      <VerifierForm {...props} action={action} />
    </QueryClientProvider>
  );
}

function VerifierForm({ id, campaign, promoters, account, now, begin, action }: SessionProps & {
  action: ReturnType<typeof useTxAction>;
}) {
  const api = useVerifierApi(id, account);
  const encrypt = useEncrypt();
  const { mutateAsync: writeContract } = useWriteContract();
  const maxPerEpoch = useReadContract({
    address: VAULT,
    abi: commissionVaultAbi,
    functionName: "MAX_REFERRALS_PER_EPOCH",
  }).data;
  const [registrations, setRegistrations] = useState<Registration[]>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const [reservation, setReservation] = useState<Reservation>();
  const [txHash, setTxHash] = useState("");
  const [sending, setSending] = useState(false);
  const [submittedEpoch, setSubmittedEpoch] = useState<number>();

  function clearSheet() {
    setRegistrations(undefined);
    setSelected(new Set());
    setReservation(undefined);
    setTxHash("");
  }

  async function call(label: string, task: (signal: AbortSignal) => Promise<Registration[]>): Promise<boolean> {
    setBusy(label);
    setError(undefined);
    try {
      setRegistrations(await task(begin()));
      setSelected(new Set());
      return true;
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) clearSheet();
      setError(describeError(e, `${label} failed.`));
      return false;
    } finally {
      setBusy(undefined);
    }
  }

  const pending = registrations?.filter((r) => r.status === "pending") ?? [];
  const verified = registrations?.filter((r) => r.status === "verified") ?? [];
  const batched = registrations?.filter((r) => r.status === "batched") ?? [];
  const reserved = new Set(reservation?.ids);
  const candidates = reservation ? verified.filter((r) => reserved.has(r.id)) : verified;
  const plan = maxPerEpoch === undefined ? undefined : planBatch(promoters, candidates, Number(maxPerEpoch));
  const epoch = reservation?.epoch ?? Number(campaign.lastEpoch + 1n);
  const windowClosed = now !== undefined && now > campaign.referralDeadline;
  const locked = !!busy || sending || action.busy;
  const storageKey = (n: number) => [SUPPORTED_CHAIN_ID, VAULT, account, id, n, "batchTx"].join(":");

  async function load() {
    await call("Loading", async (signal) => {
      const sheet = await api.list(signal);
      setReservation(sheet.reservation);
      setTxHash("");
      if (sheet.reservation) {
        try {
          setTxHash(localStorage.getItem(storageKey(sheet.reservation.epoch)) ?? "");
        } catch {
          setError("Browser storage is unavailable. Enter the transaction hash from your wallet to recover.");
        }
      }
      return sheet.registrations;
    });
  }

  async function finalize(batch: Reservation, hash: string) {
    if (!isHash(hash)) {
      setError("Enter the original batch transaction hash from your wallet.");
      return;
    }
    const done = await call("Checking receipt", (signal) => api.markBatched(signal, batch.ids, batch.epoch, hash));
    if (done) {
      setReservation(undefined);
      setTxHash("");
      try {
        localStorage.removeItem(storageKey(batch.epoch));
      } catch {
        setError("Batch confirmed. Browser storage could not be cleared. Reload registrations.");
      }
    }
  }

  async function sendBatch() {
    if (!plan || !plan.includedIds.length || locked || !Number.isSafeInteger(epoch)) return;
    const ids = plan.includedIds;
    if (reservation && (ids.length !== reservation.ids.length || ids.some((x, i) => x !== reservation.ids[i]))) {
      setError("The reserved registrations no longer match the roster. Reload before retrying.");
      return;
    }
    const signal = begin();
    setSending(true);
    setError(undefined);
    setSubmittedEpoch(epoch);
    let saved: Reservation | undefined;
    try {
      const receipt = await action.run(
        async (steps) => {
          steps.encrypting();
          const { encryptedValues, inputProof } = await encrypt.mutateAsync({
            values: plan.counts.map((count) => ({ type: "euint32", value: BigInt(count) })),
            contractAddress: VAULT,
            userAddress: account,
          });
          signal.throwIfAborted();
          const batch = {
            address: VAULT,
            abi: commissionVaultAbi,
            functionName: "recordBatch",
            args: [id, BigInt(epoch), [...encryptedValues], inputProof],
            chainId: SUPPORTED_CHAIN_ID,
            account,
          } as const;
          steps.awaitingSignature();
          const digest = keccak256(encodeFunctionData(batch));
          try {
            saved = await api.reserve(signal, ids, epoch, digest, reservation?.calls.at(-1));
            signal.throwIfAborted();
            setReservation(saved);
          } catch (error) {
            clearSheet();
            setError(describeError(error, "Reload registrations before reserving this batch again."));
            throw error;
          }
          const hash = await writeContract(batch);
          setTxHash(hash);
          try {
            localStorage.setItem(storageKey(epoch), hash);
          } catch {
            setError("Save the hash from your wallet. Browser storage is unavailable for receipt recovery.");
          }
          return hash;
        },
        { log: { kind: "recordBatch", campaignId: id } },
      );
      if (receipt && saved && !signal.aborted) {
        setTxHash(receipt.transactionHash);
        await finalize(saved, receipt.transactionHash);
      }
    } catch (error) {
      setError(describeError(error, "Reload registrations and reconcile the reserved epoch."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn" disabled={locked} onClick={() => void load()}>
          {registrations ? "Reload registrations" : "Load registrations"}
        </button>
        <span className="text-xs text-muted">Loading and verifying use signatures. Sending reserves the batch before the transaction.</span>
      </div>
      {busy && <p className="text-sm text-muted">{busy}… check your wallet.</p>}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {reservation && !locked && registrations && (
        <BatchRecovery
          batch={reservation}
          hash={txHash}
          setHash={setTxHash}
          onConfirm={() => void finalize(reservation, txHash)}
          onResend={!windowClosed && campaign.lastEpoch < BigInt(reservation.epoch) && plan?.includedIds.length
            ? () => void sendBatch()
            : undefined}
        />
      )}

      {registrations && (
        <>
          <PendingSignups
            pending={pending}
            selected={selected}
            setSelected={setSelected}
            locked={locked || !!reservation}
            onVerify={() => void call("Verifying", (signal) => api.verify(signal, [...selected]))}
          />

          <section className="card flex flex-col gap-2">
            <h2 className="font-medium">2. Send batch for epoch {epoch}</h2>
            <p className="text-xs text-muted">
              Only you see these counts. They are encrypted in your browser as one input before they leave it, and every
              promoter gets a value, so the transaction does not show who earned.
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
                promoter, {MAX_BATCH_IDS} total, or the promoter is not in this campaign).
              </p>
            )}
            {windowClosed ? (
              <p className="text-sm text-muted">The referral window has closed, so no more batches can be sent.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={
                    !plan || plan.includedIds.length === 0 || locked || !!reservation || !Number.isSafeInteger(epoch)
                  }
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

          <p className="text-sm text-muted">{batched.length} signups already counted in earlier batches.</p>
        </>
      )}
    </div>
  );
}
