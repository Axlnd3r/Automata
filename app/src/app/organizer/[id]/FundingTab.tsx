"use client";

import { useEncrypt, useShield } from "@zama-fhe/react-sdk";
import { useState, type FormEvent } from "react";
import { encodeAbiParameters, erc20Abi, parseAbi } from "viem";
import { useReadContract, useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { EncryptedValue } from "@/components/EncryptedValue";
import { confidentialTokenAbi, SUPPORTED_CHAIN_ID, TOKEN, UNDERLYING, VAULT } from "@/lib/contracts";
import { formatTokenAmount, parseTokenAmount, tokenFormatter } from "@/lib/format";
import { useTxAction } from "@/lib/useTxAction";
import type { TabProps } from "./CampaignManager";

// USDCMock on BSC testnet has a public mint (checked with eth_call on 2026-12-16).
const mintAbi = parseAbi(["function mint(address to, uint256 amount)"]);
const TEST_MINT_TOKENS = "100";

function readAmount(form: HTMLFormElement, decimals: number): bigint {
  const amount = parseTokenAmount(String(new FormData(form).get("amount") ?? ""), decimals);
  if (amount === 0n) throw new Error("Enter an amount above zero.");
  return amount;
}

export function FundingTab({ id, campaign, account, decimals, now }: TabProps) {
  const { mutateAsync: writeContract } = useWriteContract();
  const encrypt = useEncrypt();
  const shield = useShield({ address: TOKEN });
  const mintAction = useTxAction();
  const shieldAction = useTxAction();
  const fundAction = useTxAction();
  const [error, setError] = useState<string>();
  const [fundAmount, setFundAmount] = useState("");
  // Amounts that became public in this session: a funding of the same size can be matched to them.
  const [publicAmounts, setPublicAmounts] = useState<bigint[]>([]);

  const publicBalance = useReadContract({
    address: UNDERLYING,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account],
  }).data;
  const balanceHandle = useReadContract({
    address: TOKEN,
    abi: confidentialTokenAbi,
    functionName: "confidentialBalanceOf",
    args: [account],
  }).data;

  const format = tokenFormatter(decimals);
  const closed = now !== undefined && now > campaign.claimDeadline;
  let matchesPublicAmount = false;
  if (decimals !== undefined && fundAmount) {
    try {
      matchesPublicAmount = publicAmounts.includes(parseTokenAmount(fundAmount, decimals));
    } catch {
      // An amount that does not parse is reported on submit.
    }
  }

  async function mintTestTokens() {
    if (decimals === undefined) return;
    const amount = parseTokenAmount(TEST_MINT_TOKENS, decimals);
    const receipt = await mintAction.run((steps) => {
      steps.awaitingSignature();
      return writeContract({
        address: UNDERLYING,
        abi: mintAbi,
        functionName: "mint",
        args: [account, amount],
        chainId: SUPPORTED_CHAIN_ID,
      });
    });
    if (receipt) setPublicAmounts((list) => [...list, amount]);
  }

  async function onShield(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (decimals === undefined) return;
    let amount: bigint;
    try {
      amount = readAmount(event.currentTarget, decimals);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    setError(undefined);
    const receipt = await shieldAction.run(async (steps) => {
      steps.awaitingSignature();
      // The SDK sends the USDCMock approval first when the allowance is too low.
      const result = await shield.mutateAsync({ amount, approvalStrategy: "exact" });
      return result.txHash;
    }, { log: { kind: "shield", campaignId: id } });
    if (receipt) setPublicAmounts((list) => [...list, amount]);
  }

  async function onFund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (decimals === undefined) return;
    let amount: bigint;
    try {
      amount = readAmount(event.currentTarget, decimals);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    setError(undefined);
    await fundAction.run(async (steps) => {
      steps.encrypting();
      // The token imports the amount, so it is encrypted for the token, not the vault (BLUEPRINT 4.5).
      const { encryptedValues, inputProof } = await encrypt.mutateAsync({
        values: [{ type: "euint64", value: amount }],
        contractAddress: TOKEN,
        userAddress: account,
      });
      steps.awaitingSignature();
      return writeContract({
        address: TOKEN,
        abi: confidentialTokenAbi,
        functionName: "confidentialTransferAndCall",
        args: [VAULT, encryptedValues[0], inputProof, encodeAbiParameters([{ type: "uint256" }], [id])],
        chainId: SUPPORTED_CHAIN_ID,
      });
    }, { log: { kind: "fund", campaignId: id } });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-2">
        <h2 className="font-medium">Your tokens</h2>
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="text-muted">USDCMock (public)</span>
          <span className="tabular-nums">
            {publicBalance === undefined || decimals === undefined
              ? "…"
              : `${formatTokenAmount(publicBalance, decimals)} USDCMock`}
          </span>
        </div>
        <EncryptedValue label="cUSDCMock (encrypted)" handle={balanceHandle} contractAddress={TOKEN} format={format} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn" disabled={mintAction.busy} onClick={() => void mintTestTokens()}>
            Get {TEST_MINT_TOKENS} test USDCMock
          </button>
          <ActionStatus state={mintAction.state} doneMessage="Minted. The amount is public." />
        </div>
      </section>

      <form onSubmit={(e) => void onShield(e)} className="card flex flex-col gap-2">
        <h2 className="font-medium">1. Shield USDCMock into cUSDCMock</h2>
        <p className="text-sm text-warning">
          Shielding is public: the amount appears on BscScan. To keep the campaign budget private, shield a different
          amount than you plan to fund, or fund from cUSDCMock you already hold.
        </p>
        <div className="flex flex-wrap gap-2">
          <input name="amount" className="input max-w-48" inputMode="decimal" placeholder="Amount" aria-label="Amount to shield" />
          <button type="submit" className="btn" disabled={shieldAction.busy}>
            Shield
          </button>
        </div>
        <ActionStatus state={shieldAction.state} doneMessage="Shielded." />
      </form>

      <form onSubmit={(e) => void onFund(e)} className="card flex flex-col gap-2">
        <h2 className="font-medium">2. Fund the campaign</h2>
        {closed ? (
          <p className="text-sm text-muted">The claim window has closed, so this campaign can no longer be funded.</p>
        ) : (
          <>
            <p className="text-sm text-muted">
              The amount is encrypted in your browser and moved with an encrypted transfer. If your cUSDCMock balance is
              lower than the amount, the token moves zero without failing; reveal the budget afterwards to check.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                name="amount"
                className="input max-w-48"
                inputMode="decimal"
                placeholder="Amount"
                aria-label="Amount to fund"
                value={fundAmount}
                onChange={(e) => setFundAmount(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={fundAction.busy}>
                Encrypt and fund
              </button>
            </div>
            {matchesPublicAmount && (
              <p className="text-sm text-warning" role="status">
                Privacy check: you made exactly this amount public earlier in this session (mint or shield). Anyone can
                match the two transactions and learn the budget. Consider funding a different amount.
              </p>
            )}
            <ActionStatus state={fundAction.state} doneMessage="Funded. Reveal the budget to confirm the amount." />
          </>
        )}
      </form>

      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
