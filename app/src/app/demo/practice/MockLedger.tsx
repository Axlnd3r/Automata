"use client";

import { useState } from "react";
import { formatTokenAmount } from "@/lib/format";

const roles = ["Organizer", "Promoter", "Auditor", "Public"] as const;
const notes = {
  Organizer: "The organizer can reveal individual results and campaign totals.",
  Promoter: "A promoter can reveal their own values. The budget and other promoters’ earnings stay hidden.",
  Auditor: "Aggregate access shows totals. With just one promoter, totals can still reveal that person’s payout.",
  Public:
    "Addresses, timing and the claim transaction are visible. Public receipts do not reveal whether the claim paid out.",
};

// A fixed mock denomination lets the illustration work without an RPC or a wallet.
const decimals = 6;
const unit = 10n ** BigInt(decimals);
const rate = 2n * unit;
const referrals = 3n;
const owed = rate * referrals;

function Term({ label, value, count = false }: { label: string; value?: bigint; count?: boolean }) {
  return (
    <div>
      <dt className="telemetry">{label}</dt>
      <dd>
        {value === undefined ? (
          <span className="masked">
            <svg
              aria-hidden="true"
              width="24"
              height="28"
              viewBox="0 0 24 28"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 12V8a6 6 0 0 1 12 0v4M3 12h18v14H3zM12 17v4" />
            </svg>
            <span className="sr-only">Encrypted</span>
          </span>
        ) : count ? (
          value.toString()
        ) : (
          formatTokenAmount(value, decimals, 0)
        )}
      </dd>
    </div>
  );
}

export function MockLedger() {
  const [view, setView] = useState<(typeof roles)[number]>("Organizer");
  const [short, setShort] = useState(false);
  const budget = (short ? 4n : 20n) * unit;
  const paid = budget >= owed ? owed : 0n;
  const personal = view === "Organizer" || view === "Promoter";
  const totals = view === "Organizer" || view === "Auditor";

  return (
    <section className="mock-ledger" id="visibility" aria-label="Mock commission example">
      <div className="guide-bar">
        <div>
          <p className="telemetry">Mock example / cUSDCMock</p>
          <h2>Who can see the numbers?</h2>
        </div>
        <div className="view-options" role="group" aria-label="View as">
          {roles.map((role) => (
            <button
              key={role}
              type="button"
              aria-pressed={view === role}
              className="btn btn-sm"
              onClick={() => setView(role)}
            >
              {role}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true" className="ledger-result">
        <div className="equations">
          <dl className="equation" aria-label="Commission before claim">
            <Term label="Rate" value={personal ? rate : undefined} />
            <Term label="Signups" value={personal ? referrals : undefined} count />
            <Term label="Owed" value={personal ? owed : undefined} />
          </dl>
          <dl className="equation" aria-label="Campaign after claim">
            <Term label="Funded" value={totals ? budget : undefined} />
            <Term label="Total paid" value={totals ? paid : undefined} />
            <Term label="Left" value={totals ? budget - paid : undefined} />
          </dl>
        </div>
        <p>{notes[view]}</p>
        {personal && (
          <p>
            {short
              ? "The budget falls short. The promoter receives 0 and keeps all 3 referrals for another claim before the deadline."
              : "The promoter receives 6 cUSDCMock. The three paid referrals clear."}
          </p>
        )}
      </div>
      {view !== "Public" && (
        <button className="btn" type="button" aria-pressed={short} onClick={() => setShort(!short)}>
          {short ? "Restore funded example" : "Try a budget shortfall"}
        </button>
      )}
    </section>
  );
}
