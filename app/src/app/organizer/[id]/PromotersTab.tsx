"use client";

import { useEncrypt } from "@zama-fhe/react-sdk";
import { useState, type FormEvent } from "react";
import { getAddress, isAddress, type Address } from "viem";
import { useReadContract, useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { EncryptedValue } from "@/components/EncryptedValue";
import { usePromoterHandles } from "@/lib/campaign";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { parseTokenAmount, shortHex, tokenFormatter } from "@/lib/format";
import { useTxAction } from "@/lib/useTxAction";
import type { TabProps } from "./CampaignManager";

interface Row {
  address: string;
  rate: string;
}

const EMPTY_ROW: Row = { address: "", rate: "" };

function validateRows(
  rows: Row[],
  existing: readonly Address[],
  decimals: number,
  maxRate: bigint,
): { promoters: Address[]; rates: bigint[] } | string {
  const promoters: Address[] = [];
  const rates: bigint[] = [];
  for (const [i, row] of rows.entries()) {
    const n = i + 1;
    if (!isAddress(row.address.trim())) return `Row ${n}: enter a valid promoter address.`;
    const promoter = getAddress(row.address.trim());
    if (existing.includes(promoter) || promoters.includes(promoter)) {
      return `Row ${n}: ${shortHex(promoter)} is already a promoter in this campaign.`;
    }
    let rate: bigint;
    try {
      rate = parseTokenAmount(row.rate, decimals);
    } catch (error) {
      return `Row ${n}: ${error instanceof Error ? error.message : "enter a valid rate."}`;
    }
    if (rate === 0n) return `Row ${n}: the rate must be more than zero.`;
    // The contract silently caps the rate; rejecting here avoids a surprise.
    if (rate > maxRate) return `Row ${n}: the rate can be at most ${tokenFormatter(decimals)(maxRate)} per signup.`;
    promoters.push(promoter);
    rates.push(rate);
  }
  return { promoters, rates };
}

function PromoterList({ id, promoters, decimals }: Pick<TabProps, "id" | "promoters" | "decimals">) {
  const { handles } = usePromoterHandles(id, promoters);
  const format = tokenFormatter(decimals);
  if (promoters.length === 0) return <p className="text-sm text-muted">No promoters yet.</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {promoters.map((promoter) => {
        const h = handles.get(promoter);
        return (
          <li key={promoter} className="card">
            <p className="font-mono text-sm" title={promoter}>
              {shortHex(promoter)}
            </p>
            <div className="divide-y divide-line">
              <EncryptedValue label="Rate per signup" handle={h?.rate} format={format} />
              <EncryptedValue label="Referrals not yet paid" handle={h?.pending} format={(v) => v.toString()} />
              <EncryptedValue label="Paid so far" handle={h?.paid} format={format} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function PromotersTab({ id, campaign, promoters, account, decimals, now }: TabProps) {
  const encrypt = useEncrypt();
  const { mutateAsync: writeContract } = useWriteContract();
  const action = useTxAction();
  const maxRate = useReadContract({ address: VAULT, abi: commissionVaultAbi, functionName: "MAX_RATE" }).data;
  const maxPromoters = useReadContract({ address: VAULT, abi: commissionVaultAbi, functionName: "MAX_PROMOTERS" }).data;
  const [rows, setRows] = useState<Row[]>([EMPTY_ROW]);
  const [formError, setFormError] = useState<string>();

  const slotsLeft = maxPromoters === undefined ? undefined : Number(maxPromoters) - promoters.length;
  const windowClosed = now !== undefined && now > campaign.referralDeadline;

  function update(i: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (decimals === undefined || maxRate === undefined || slotsLeft === undefined) return;
    if (rows.length > slotsLeft) {
      setFormError(`A campaign holds at most ${maxPromoters} promoters; ${slotsLeft} slots are left.`);
      return;
    }
    const result = validateRows(rows, promoters, decimals, maxRate);
    if (typeof result === "string") {
      setFormError(result);
      return;
    }
    setFormError(undefined);
    const receipt = await action.run(async (steps) => {
      steps.encrypting();
      // All rates go in one encrypted input bound to the vault and this organizer (BLUEPRINT 4.5).
      const { encryptedValues, inputProof } = await encrypt.mutateAsync({
        values: result.rates.map((value) => ({ type: "euint64", value })),
        contractAddress: VAULT,
        userAddress: account,
      });
      steps.awaitingSignature();
      return writeContract({
        address: VAULT,
        abi: commissionVaultAbi,
        functionName: "addPromoters",
        args: [id, result.promoters, [...encryptedValues], inputProof],
        chainId: SUPPORTED_CHAIN_ID,
      });
    }, { log: { kind: "addPromoters", campaignId: id } });
    if (receipt) setRows([EMPTY_ROW]);
  }

  return (
    <div className="flex flex-col gap-4">
      <PromoterList id={id} promoters={promoters} decimals={decimals} />
      {windowClosed ? (
        <p className="text-sm text-muted">The referral window has closed, so no promoters can be added.</p>
      ) : slotsLeft === 0 ? (
        <p className="text-sm text-muted">This campaign has the maximum of {maxPromoters?.toString()} promoters.</p>
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} className="card flex flex-col gap-3">
          <h2 className="font-medium">Add promoters</h2>
          <p className="text-xs text-muted">
            Rates are encrypted in your browser before they are sent. BscScan shows only the promoter addresses.
          </p>
          {rows.map((row, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
              <input
                aria-label={`Promoter ${i + 1} address`}
                className="input font-mono"
                placeholder="0x… promoter address"
                value={row.address}
                onChange={(e) => update(i, { address: e.target.value })}
              />
              <input
                aria-label={`Promoter ${i + 1} rate per signup`}
                className="input"
                inputMode="decimal"
                placeholder="Rate per signup"
                value={row.rate}
                onChange={(e) => update(i, { rate: e.target.value })}
              />
              <button
                type="button"
                className="btn"
                disabled={rows.length === 1}
                onClick={() => setRows((current) => current.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </div>
          ))}
          {formError && (
            <p className="text-sm text-danger" role="alert">
              {formError}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn"
              disabled={slotsLeft !== undefined && rows.length >= slotsLeft}
              onClick={() => setRows((current) => [...current, EMPTY_ROW])}
            >
              Add another
            </button>
            <button type="submit" className="btn btn-primary" disabled={action.busy || decimals === undefined}>
              Encrypt rates and add
            </button>
            <ActionStatus state={action.state} doneMessage="Promoters added." />
          </div>
          {slotsLeft !== undefined && <p className="text-xs text-muted">{slotsLeft} promoter slots left.</p>}
        </form>
      )}
    </div>
  );
}
