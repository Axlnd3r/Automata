"use client";

import Link from "next/link";
import { useState } from "react";
import type { ClaimReport } from "@/lib/claim-audit/report";
import { txUrl } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";

const stages = ["Verify the receipts", "Test the debit", "Read the result"];

export function ReceiptWalkthrough() {
  const [report, setReport] = useState<ClaimReport>();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = !report ? 0 : checked ? 2 : 1;
  const summary = report?.summary;
  const claim = summary?.claims[0];

  async function verify() {
    setBusy(true);
    setError("");
    try {
      const { inspectCampaign, hasSnapshot } = await import("@/lib/claim-audit/report");
      if (!hasSnapshot("4")) {
        setError("This vault has no saved campaign #4. Open Public view to inspect its campaigns.");
        return;
      }
      const saved = await inspectCampaign("4", false);
      if (saved.summary.source !== "saved" || !saved.summary.claims.length) {
        setError("The saved claim is missing. Open Public view to check the campaign history.");
        return;
      }
      setReport(saved);
    } catch (reason) {
      setError(describeError(reason, "Could not verify the saved receipts. Reload and retry."));
    } finally {
      setBusy(false);
    }
  }

  function testCopy() {
    if (!report) return;
    setError("");
    try {
      report.testDebit(0);
      setChecked(true);
    } catch (reason) {
      setError(
        describeError(reason, "The check could not confirm rejection. Inspect the live campaign before relying on it."),
      );
    }
  }

  return (
    <section className="walkthrough" aria-label="Guided claim check">
      <ol className="tour-steps">
        {stages.map((label, index) => (
          <li key={label} aria-current={index === current ? "step" : undefined}>
            <span className="telemetry">0{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <div className="tour-action">
        <div aria-live="polite" aria-atomic="true" className="grid gap-3">
          {!summary || !claim ? (
            <>
              <h2>Start with the public record</h2>
              <p>
                The vault multiplies the encrypted rate by the verified signup count. It checks the result against the
                remaining budget.
              </p>
              <p>
                Run the same checks as Claim Inspector on the saved receipts, from campaign creation to the first claim.
              </p>
            </>
          ) : (
            <>
              <h2>{checked ? "Altered copy rejected" : "The saved receipts match"}</h2>
              <p className="telemetry">Saved snapshot / Block {summary.block}</p>
              <dl className="tour-stats">
                <div>
                  <dt>Receipts</dt>
                  <dd>{summary.receipts.length}</dd>
                </div>
                <div>
                  <dt>FHE operations</dt>
                  <dd>{summary.operations}</dd>
                </div>
                <div>
                  <dt>Final handles</dt>
                  <dd>{summary.finalHandles}</dd>
                </div>
              </dl>
              {checked ? (
                <>
                  <p>
                    The checker caught a debit based on the request. The vault must subtract what the token actually
                    transferred, which can be zero.
                  </p>
                  <p>{summary.scope}</p>
                  <p>
                    To compare the records with BSC, open campaign #4, select “Inspect claims”, then “Check on BSC”.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    A handle points to an encrypted value. The token can transfer less than requested. Which handle did
                    the vault use to reduce the budget?
                  </p>
                  <dl className="tour-handles">
                    <dt>Requested</dt>
                    <dd title={claim.requested}>{shortHex(claim.requested)}</dd>
                    <dt>Transferred</dt>
                    <dd title={claim.sent}>{shortHex(claim.sent)}</dd>
                  </dl>
                  <p>
                    Substitute the requested handle in a local copy and check whether the accounting rule catches it.
                    The chain stays unchanged.
                  </p>
                </>
              )}
              <a className="link justify-self-start" href={txUrl(claim.hash)} target="_blank" rel="noreferrer">
                View claim on BscScan
              </a>
            </>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="tour-buttons">
          {!report ? (
            <button type="button" className="btn btn-primary" disabled={busy} onClick={verify}>
              {busy ? "Checking…" : "Verify saved receipts"}
            </button>
          ) : !checked ? (
            <button type="button" className="btn btn-primary" onClick={testCopy}>
              Test altered copy
            </button>
          ) : (
            <Link href="/public/4" className="btn btn-primary">
              Open campaign #4
            </Link>
          )}
          {report && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setChecked(false);
                setReport(undefined);
                setError("");
              }}
            >
              Start over
            </button>
          )}
          {error && (
            <Link href="/public" className="link">
              Browse public campaigns
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
