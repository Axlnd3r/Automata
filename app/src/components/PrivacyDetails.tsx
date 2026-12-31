"use client";

import { useRef } from "react";
import Link from "next/link";

const ENCRYPTED = [
  "Each promoter's rate per signup",
  "Verified signups waiting to be paid",
  "What each promoter has been paid",
  "Campaign budget, total funded and total paid",
];

const PUBLIC = [
  "Organizer, verifier, auditor and promoter addresses",
  "When each transaction happened",
  "How many promoters a campaign has",
  "That a batch was recorded or a claim was made",
];

const sections = [
  { label: "Encrypted", items: ENCRYPTED },
  { label: "Public", items: PUBLIC },
];

export function PrivacyDetails() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        Explore privacy<span className="sr-only"> details</span>
      </button>
      <dialog ref={ref} aria-labelledby="privacy-title" className="privacy">
        <div className="flex justify-between items-center gap-3">
          <h2 className="telemetry" id="privacy-title">
            Privacy on BSC testnet
          </h2>
          <form method="dialog">
            <button className="btn">Close</button>
          </form>
        </div>
        <p className="privacy-heading">Amounts are encrypted. Addresses and timing are public.</p>
        <div className="grid gap-8 sm:grid-cols-2">
          {sections.map(({ label, items }) => (
            <section key={label}>
              <h3 className="telemetry">{label}</h3>
              <ul>
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="grid gap-3">
          <p>Verifiers see mock signups. Shielding amounts are public. Use test tokens only.</p>
          <p>
            In campaign #4, choose a rate and enter an address under “Try to read an encrypted value”. Select “Ask the
            ACL contract” to check its permissions without signing.
          </p>
          <Link href="/public/4" className="link justify-self-start" onClick={() => ref.current?.close()}>
            Check access in campaign #4
          </Link>
        </div>
      </dialog>
    </>
  );
}
