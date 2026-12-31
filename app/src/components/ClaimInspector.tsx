"use client";

import { useState } from "react";
import type { ClaimReport } from "@/lib/claim-audit/report";
import type { Claim } from "@/lib/claim-audit/verify";
import { txUrl } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";

type Summary = ClaimReport["summary"];

function exportSummary(summary: Summary) {
  const blob = new Blob([JSON.stringify(summary, null, 2) + "\n"], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `automata-claims-${summary.campaignId}-${summary.block}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function ClaimSteps({ claim }: { claim: Claim }) {
  const steps = [
    [
      "Calculate commission",
      "Multiply the capped rate by pending referrals.",
      {
        Rate: claim.rate,
        Pending: claim.pending,
        Owed: claim.owed,
      },
    ],
    [
      "Check campaign funds",
      "Request the full commission if the budget covers it, or zero otherwise.",
      {
        Covered: claim.covered,
        Requested: claim.requested,
      },
    ],
    [
      "Trace the token transfer",
      "The token checks its own balance and returns a handle for what it transferred.",
      {
        Requested: claim.requested,
        Transferred: claim.sent,
      },
    ],
    [
      "Update the vault",
      "The vault uses the transferred handle for all three balances. Referrals clear when the transfer equals the commission.",
      {
        Transferred: claim.sent,
        Settled: claim.settled,
        "Pending after": claim.pendingAfter,
        "Budget after": claim.budgetAfter,
        "Total paid after": claim.paidAfter,
        "Promoter paid after": claim.paidToAfter,
      },
    ],
  ] as const;
  return (
    <ol className="divide-y divide-line">
      {steps.map(([title, explanation, handles], i) => (
        <li key={title}>
          <details className="py-2">
            <summary className="cursor-pointer font-medium">
              <span className="mx-2 font-mono text-xs text-accent">0{i + 1}</span>
              {title}
            </summary>
            <p className="my-2 text-muted">{explanation}</p>
            <dl className="grid gap-x-3 gap-y-1 rounded bg-bg p-3 text-xs sm:grid-cols-[auto_1fr]">
              {Object.entries(handles).map(([label, handle]) => (
                <div className="contents" key={label}>
                  <dt className="font-medium">{label}</dt>
                  <dd className="mb-1 break-all font-mono sm:mb-0">{handle}</dd>
                </div>
              ))}
            </dl>
          </details>
        </li>
      ))}
    </ol>
  );
}

function Replay({ report }: { report: ClaimReport }) {
  const { summary, testDebit } = report;
  const { claims, receipts, source, block } = summary;
  const [index, setIndex] = useState(claims.length - 1);
  const [control, setControl] = useState<"idle" | "rejected" | "failed">("idle");
  const claim = claims[index];
  function testCopy() {
    try {
      testDebit(index);
      setControl("rejected");
    } catch {
      setControl("failed");
    }
  }
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <div role="status">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-accent-soft px-2 py-1 text-xs font-medium text-accent">Rules matched</span>
          <span className="text-xs font-medium">
            {source === "saved" ? "Saved snapshot" : "Live BSC check"} · Block {block}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted">{summary.history}</p>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-line rounded border border-line bg-bg py-2">
        {(
          [
            ["Receipts", receipts.length],
            ["FHE operations", summary.operations],
            ["Final handles", summary.finalHandles],
          ] as const
        ).map(([label, count]) => (
          <div className="flex flex-col-reverse justify-end px-2 sm:px-4" key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-mono text-lg font-medium">{count}</dd>
          </div>
        ))}
      </dl>
      {claims.length > 1 && (
        <label className="text-xs font-medium">
          Claim transaction
          <select
            className="input mt-1"
            value={index}
            onChange={(e) => {
              setIndex(Number(e.target.value));
              setControl("idle");
            }}
          >
            {claims.map((c, i) => (
              <option key={c.hash} value={i}>
                {shortHex(c.hash)} · {shortHex(c.promoter)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pb-1">
          <a className="link font-mono" href={txUrl(claim.hash)} title={claim.hash} target="_blank" rel="noreferrer">
            {shortHex(claim.hash)}
          </a>
          <span className="text-xs text-muted">
            Promoter <code title={claim.promoter}>{shortHex(claim.promoter)}</code> · {claim.operations} claim
            operations
          </span>
        </div>
        <ClaimSteps key={claim.hash} claim={claim} />
        <details className="border-t border-line pt-2">
          <summary className="cursor-pointer text-xs font-medium text-accent">All checked transactions</summary>
          <ol className="mt-2 space-y-1 text-xs">
            {receipts.map((r) => (
              <li key={r.hash} className="flex flex-wrap justify-between gap-1">
                <span>{r.kind}</span>
                <a className="link font-mono" href={txUrl(r.hash)} title={r.hash} target="_blank" rel="noreferrer">
                  {shortHex(r.hash)}
                </a>
              </li>
            ))}
          </ol>
        </details>
      </div>
      <p className="text-xs text-muted">{summary.scope}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={control === "failed"}
          onClick={() => exportSummary(summary)}
        >
          Export JSON
        </button>
        <button type="button" className="btn" onClick={testCopy}>
          Test altered copy
        </button>
      </div>
      {control === "rejected" && (
        <p role="status" className="text-xs text-accent">
          Altered copy rejected. The budget debit must use the transferred handle. Replacing it with the requested
          handle failed the check.
        </p>
      )}
      {control === "failed" && (
        <p role="alert" className="text-xs text-danger">
          Could not confirm rejection of the altered debit. Repeat the BSC check before using this report.
        </p>
      )}
    </div>
  );
}

export function ClaimInspector({ id }: { id: bigint }) {
  const [report, setReport] = useState<ClaimReport>();
  const [hasSaved, setHasSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function inspect(live: boolean) {
    setPending(true);
    setError("");
    setReport(undefined);
    try {
      const { inspectCampaign, hasSnapshot } = await import("@/lib/claim-audit/report");
      setHasSaved(hasSnapshot(id.toString()));
      setReport(await inspectCampaign(id.toString(), live));
    } catch (cause) {
      setError(describeError(cause, "Could not inspect the claim. Check the RPC and retry."));
    } finally {
      setPending(false);
    }
  }
  const opened = !!report || !!error || pending;
  return (
    <section className="card flex min-w-0 flex-col gap-3 text-sm" aria-label="Claim Inspector">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-48 flex-1">
          <h2 className="font-medium">Claim Inspector</h2>
          <p className="mt-1 text-xs text-muted">
            Trace a claim from encrypted referrals to the budget debit using public receipts. No signature or decryption
            required.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasSaved && !pending && report?.summary.source !== "saved" && (
            <button type="button" className="btn" onClick={() => inspect(false)}>
              View saved snapshot
            </button>
          )}
          <button type="button" className="btn" disabled={pending} onClick={() => inspect(opened)}>
            {pending ? "Checking…" : opened ? "Check on BSC" : "Inspect claims"}
          </button>
        </div>
      </div>
      {pending && (
        <p role="status" className="text-xs text-muted">
          Checking campaign receipts and vault handles…
        </p>
      )}
      {error && (
        <p role="alert" className="break-words text-xs text-danger">
          No match confirmed. {error} Check the receipt history and retry after the latest transactions have settled.
        </p>
      )}
      {report && <Replay key={report.summary.source + report.summary.blockHash} report={report} />}
    </section>
  );
}
