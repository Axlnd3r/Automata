"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MockLedger } from "./MockLedger";
import { StepDrawing } from "./StepDrawing";
import "./practice.css";
import "./print.css";

const steps = [
  {
    title: "Create a campaign",
    short: "Create",
    actor: "Wallet A / Organizer",
    instructions:
      "Connect wallet A in Organizer. Leave the verifier blank to approve signups yourself. Set a referral deadline in the future and a later claim deadline.",
    check: "Save the campaign number that opens after confirmation.",
    screen: "Organizer / New campaign",
    fields: [
      ["Verifier address", "Leave blank"],
      ["Referrals accepted until", "Tomorrow"],
      ["Claims accepted until", "Next week"],
    ],
    action: "Create campaign",
    href: "/organizer",
  },
  {
    title: "Add a promoter",
    short: "Set rate",
    actor: "Wallet A / Organizer",
    instructions:
      "Open Promoters in the campaign. Enter wallet B’s address and set the commission to 2 cUSDCMock for each verified signup.",
    check: "Confirm that B is listed. The rate is encrypted in your browser.",
    screen: "Campaign / Promoters",
    fields: [
      ["Promoter address", "Wallet B"],
      ["Rate per signup", "2"],
    ],
    action: "Encrypt rates and add",
    href: "/organizer",
  },
  {
    title: "Fund the campaign",
    short: "Fund",
    actor: "Wallet A / Organizer",
    instructions:
      "In Funding, select Get 100 test USDCMock. Shield 50, then encrypt and fund 20 cUSDCMock. The amount you shield is public.",
    check: "Select Reveal on the budget and confirm it shows 20.",
    screen: "Campaign / Funding",
    fields: [
      ["Get test USDCMock", "100"],
      ["Shield", "50"],
      ["Amount to fund", "20"],
    ],
    action: "Encrypt and fund",
    href: "/organizer",
  },
  {
    title: "Register three times",
    short: "Refer",
    actor: "Wallet B / Promoter",
    instructions:
      "Switch to wallet B. Open the campaign in Promoter and select Copy link. Visit that link three times, registering a different mock nickname each time.",
    check: "Each signup should show a confirmation. Attendees need no wallet.",
    screen: "Referral link / Mock event",
    fields: [
      ["Display name", "Nickname only"],
      ["Repeat for", "3 signups"],
    ],
    action: "Register",
    href: "/promoter",
  },
  {
    title: "Verify the signups",
    short: "Verify",
    actor: "Wallet A / Verifier",
    instructions:
      "Return to wallet A. Open Verifier, load registrations, select the three nicknames and choose Verify selected. Send the encrypted batch before referrals close.",
    check: "Complete the receipt check. If interrupted, recover the batch before retrying.",
    screen: "Campaign / Verifier",
    fields: [
      ["Load registrations", "3 pending"],
      ["Verify selected", "3 selected"],
    ],
    action: "Encrypt and send batch (3 signups)",
    href: "/organizer",
  },
  {
    title: "Claim and compare",
    short: "Claim",
    actor: "Wallet B / Promoter",
    instructions:
      "Switch to wallet B. Reveal the rate and unpaid referrals. Claim before the deadline and confirm the wallet prompts for this campaign.",
    check:
      "B should receive 6 cUSDCMock. Switch back to A to reveal 14 remaining. Previously revealed values clear when you switch.",
    screen: "Promoter / Claim your commission",
    fields: [
      ["Your rate per signup", "2 cUSDCMock"],
      ["Verified referrals not yet paid", "3"],
    ],
    action: "Claim",
    href: "/promoter",
  },
] as const;

function Preview({ step, practice }: { step: (typeof steps)[number]; practice: () => void }) {
  return (
    <figure className="action-preview">
      <figcaption className="telemetry">Example screen / {step.screen}</figcaption>
      <dl>
        {step.fields.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="action-target" onClick={practice} aria-label={`Practice ${step.action}`}>
        <span>{step.action}</span>
        <svg aria-hidden="true" viewBox="0 0 36 38" width="36" height="38">
          <path
            d="M3 3 30 14l-11 3 10 11-5 4-10-11-4 10Z"
            fill="currentColor"
            stroke="var(--color-bg)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <p className="telemetry">Practice this action / No transaction</p>
    </figure>
  );
}

export default function PracticePage() {
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState(0);
  const detail = useRef<HTMLDivElement>(null);
  const step = steps[index];
  function practice() {
    if (index < steps.length - 1) {
      setIndex(index + 1);
      detail.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    // The illustrated claim always uses the funded example, even after a shortfall comparison.
    setResult(result + 1);
    requestAnimationFrame(() => document.getElementById("visibility")?.scrollIntoView());
  }
  return (
    <main className="commission-guide">
      <div className="guide-bar">
        <div>
          <p className="telemetry">Mock walkthrough / BSC testnet / Chain 97</p>
          <h1>How private commissions work</h1>
          <p>An organizer pays 2 cUSDCMock per verified signup. Follow three signups from referral to payout.</p>
        </div>
        <div className="guide-tools">
          <a href="#visibility" className="link">
            Compare roles
          </a>
          <button type="button" className="btn" onClick={() => window.print()}>
            Print guide
          </button>
        </div>
      </div>
      <section className="guide-steps" aria-label="Two-wallet walkthrough">
        <ol>
          {steps.map((item, i) => (
            <li key={item.title}>
              <button
                type="button"
                aria-label={item.title}
                aria-current={i === index ? "step" : undefined}
                onClick={() => setIndex(i)}
              >
                <StepDrawing index={i} />
                <span>
                  <span className="telemetry">0{i + 1}</span> {item.short}
                </span>
              </button>
              <div className="print-step">
                <p className="telemetry">{item.actor}</p>
                <p>{item.instructions}</p>
                <p className="telemetry">{item.action}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="step-detail" ref={detail}>
          <div className="step-copy">
            <div aria-live="polite" aria-atomic="true">
              <p className="telemetry">
                {index + 1} / {steps.length} · {step.actor}
              </p>
              <h2>{step.title}</h2>
              <p>{step.instructions}</p>
              <p>{step.check}</p>
            </div>
            <div className="step-actions">
              {index > 0 && (
                <button className="btn" type="button" onClick={() => setIndex(index - 1)}>
                  Back
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={() => setIndex((index + 1) % steps.length)}>
                {index === steps.length - 1 ? "Start over" : "Next step"}
              </button>
              <Link href={step.href} target="_blank" rel="noreferrer" className="link">
                {step.href === "/organizer" ? "Open Organizer" : "Open Promoter"}
              </Link>
            </div>
          </div>
          <Preview step={step} practice={practice} />
        </div>
      </section>
      <p className="guide-note">
        Explore without a wallet. To follow along on testnet, use two accounts with tBNB for gas. Open the app in a new
        tab and advance this guide manually.
      </p>
      <MockLedger key={result} />
      <section className="print-result">
        <div className="printed-totals">
          <div>
            <span className="telemetry">Rate × signups = commission</span>
            <p>2 × 3 = 6</p>
          </div>
          <div>
            <span className="telemetry">Funded − paid = remaining</span>
            <p>20 − 6 = 14</p>
          </div>
        </div>
        <p>
          The promoter earns 6 cUSDCMock. The organizer and aggregate auditor can check the totals. With only 4
          available, the vault pays zero and preserves all three referrals for a later claim.
        </p>
        <p>
          Each promoter can reveal their own results. The public can see addresses, timing and promoter count. The
          verifier sees mock registrations and is trusted to report them accurately.
        </p>
      </section>
      <div className="guide-footer">
        <Link href="/demo" className="link">
          Try a saved claim without a wallet
        </Link>
        <Link href="/vision" className="link">
          Why Automata?
        </Link>
      </div>
    </main>
  );
}
