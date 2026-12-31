"use client";

import { useRef } from "react";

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
      <button type="button" className="link" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        Privacy details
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
        <p>
          Automata uses Zama FHE to calculate commissions. The verifier can see mock signups before encrypting referral
          counts. Use test tokens only.
        </p>
      </dialog>
    </>
  );
}
