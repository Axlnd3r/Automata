"use client";

import Link from "next/link";
import { useState } from "react";
import "../../tour.css";

const steps = [
  {
    title: "Create a campaign",
    actor: "Wallet A / Organizer",
    instructions:
      "Open Organizer and connect wallet A. Leave the verifier empty to verify signups yourself. Choose a future referral deadline and a later claim deadline, then select Create campaign.",
    check: "Keep the campaign number. Finish verification before referrals close.",
    href: "/organizer",
  },
  {
    title: "Add a promoter",
    actor: "Wallet A / Organizer",
    instructions:
      "In your campaign, open Promoters. Add wallet B’s address and enter a rate of 2 cUSDCMock per signup. Encrypt and submit the rate.",
    check: "Confirm that B appears on the promoter list.",
    href: "/organizer",
  },
  {
    title: "Fund the campaign",
    actor: "Wallet A / Organizer",
    instructions:
      "In Funding, select Get 100 test USDCMock. Shield 50, then use Encrypt and fund for 20 cUSDCMock. The shield amount is public.",
    check: "Reveal the remaining budget. Continue once it shows 20 cUSDCMock.",
    href: "/organizer",
  },
  {
    title: "Register three times",
    actor: "Wallet B / Promoter",
    instructions:
      "Switch to wallet B and open your campaign in Promoter. Copy the referral link. Open it three times and submit a different nickname each time. Use only mock data.",
    check: "Each signup should show a registration confirmation. No wallet is needed on the signup page.",
    href: "/promoter",
  },
  {
    title: "Verify the signups",
    actor: "Wallet A / Verifier",
    instructions:
      "Switch back to A. In the campaign’s Verifier tab, load registrations. Select the three nicknames, verify them and choose Encrypt and send batch. Complete the receipt check.",
    check: "Confirm that the epoch was recorded. If interrupted, use the recovery option before sending again.",
    href: "/organizer",
  },
  {
    title: "Claim and compare",
    actor: "Wallet B / Promoter",
    instructions:
      "Switch to B. Reveal the rate and pending referrals. With a rate of 2 and three verified signups, select Claim before claims close. Approve the permit and transaction when prompted.",
    check:
      "With no other activity, B should receive 6 cUSDCMock and A should see 14 remaining. Switch accounts and confirm the previous wallet’s revealed values disappear.",
    href: "/promoter",
  },
];

export default function PracticePage() {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  return (
    <main className="tour">
      <div className="tour-heading">
        <p className="telemetry">BSC testnet / Chain 97 / Test tokens only</p>
        <h1>Run a test campaign.</h1>
        <p>
          Use two test accounts with tBNB for gas. The app opens in a separate tab. Return here to advance the guide
          manually.
        </p>
      </div>
      <section className="walkthrough" aria-label="Two-wallet walkthrough">
        <ol className="tour-steps">
          {steps.map((item, i) => (
            <li key={item.title} aria-current={i === index ? "step" : undefined}>
              <span className="telemetry">0{i + 1}</span>
              <button type="button" onClick={() => setIndex(i)}>
                {item.title}
              </button>
            </li>
          ))}
        </ol>
        <div className="tour-action">
          <div className="grid gap-3" aria-live="polite" aria-atomic="true">
            <p className="telemetry">
              {index + 1} / {steps.length} · {step.actor}
            </p>
            <h2>{step.title}</h2>
            <p>{step.instructions}</p>
            <p>{step.check}</p>
          </div>
          <div className="tour-buttons">
            <Link href={step.href} target="_blank" rel="noreferrer" className="btn btn-primary">
              {step.href === "/organizer" ? "Open Organizer" : "Open Promoter"}
            </Link>
            {index > 0 && (
              <button className="btn" type="button" onClick={() => setIndex(index - 1)}>
                Back
              </button>
            )}
            <button type="button" className="btn" onClick={() => setIndex((index + 1) % steps.length)}>
              {index === steps.length - 1 ? "Start over" : "Next step"}
            </button>
          </div>
        </div>
      </section>
      <div className="tour-footer">
        <Link href="/demo" className="link">
          Try without a wallet
        </Link>
        <Link href="/vision" className="link">
          Why Automata?
        </Link>
      </div>
    </main>
  );
}
