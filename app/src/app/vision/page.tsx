import Link from "next/link";
import type { Metadata } from "next";
import { txUrl } from "@/lib/contracts";
import "../tour.css";

export const metadata: Metadata = { title: "Why Automata? · Evidence and roadmap" };

const milestones = [
  {
    when: "Days 01–30",
    title: "Verify the source",
    goal: "Prototype a ticketing integration with signed signup records. Test duplicate, invalid and revoked entries. Compare accepted records with the counts submitted by the verifier.",
  },
  {
    when: "Days 31–60",
    title: "Run a testnet pilot",
    goal: "Recruit one event organizer and three promoters. Reconcile every eligible signup and claim against an independent ledger. Target zero missing or duplicate credits.",
  },
  {
    when: "Days 61–90",
    title: "Publish the findings",
    goal: "Publish discrepancies, gas per batch and time to claim. Ask the organizer if they would run a second campaign. Prepare the vault and app for independent review.",
  },
];

export default function VisionPage() {
  return (
    <main className="tour vision">
      <div className="tour-heading">
        <p className="telemetry">Why Automata? / Confidential commissions</p>
        <h1>
          Check the payout rules.
          <br />
          Keep negotiated rates private.
        </h1>
        <p>
          Event organizers need to account for every commission. Promoters need to check their earnings without showing
          competitors what they negotiated.
        </p>
      </div>
      <div className="vision-pair">
        <section>
          <p className="telemetry">01 / The case for Automata</p>
          <h2>One budget, different views</h2>
          <p>
            Zama FHE lets the vault multiply an encrypted rate by verified referrals and check the shared budget. A
            promoter can reveal their own result. An aggregate auditor can reconcile totals without reading individual
            rates.
          </p>
          <p>Anyone can trace the accounting rule. Addresses, timing and the number of promoters remain public.</p>
        </section>
        <section>
          <p className="telemetry">02 / Tested on BSC testnet</p>
          <h2>What you can check today</h2>
          <p>
            In campaign #4, another promoter was denied access to the claimant’s rate. The team disclosed the auditor’s
            test results below. Public receipts alone cannot reveal those amounts.
          </p>
          <dl className="tour-stats">
            <div>
              <dt>Funded</dt>
              <dd>20</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>6</dd>
            </div>
            <div>
              <dt>Remaining</dt>
              <dd>14</dd>
            </div>
          </dl>
          <p className="telemetry">cUSDCMock / Disclosed test results</p>
          <div className="tour-buttons">
            <Link href="/demo" className="link">
              Test the accounting rule
            </Link>
            <a
              className="link"
              href={txUrl("0x0ba4c155cfcc960968fd681187a586205806f51a2f9e84d4954aaa95b8e68a51")}
              target="_blank"
              rel="noreferrer"
            >
              Claim receipt
            </a>
          </div>
        </section>
      </div>
      <section className="vision-plan">
        <p className="telemetry">03 / Proposed first 90 days</p>
        <h2>What would winning fund?</h2>
        <p>
          Today, a verifier reports the signup counts. The vault cannot tell whether those signups were genuine. We
          would use an award to test that link with a ticketing platform and an event organizer.
        </p>
        <ol>
          {milestones.map(({ when, title, goal }) => (
            <li key={when}>
              <p className="telemetry">{when}</p>
              <h3>{title}</h3>
              <p>{goal}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="vision-pair">
        <div>
          <p className="telemetry">04 / Launch conditions</p>
          <h2>Before real funds</h2>
          <p>
            Stay on testnet until the pilot reconciles, an independent review is complete, material issues are resolved,
            and the target chain has a supported confidential token and SDK.
          </p>
        </div>
        <div>
          <p className="telemetry">05 / Longer term</p>
          <h2>From events to affiliate programs</h2>
          <p>
            After validating event commissions, test encrypted volume bonuses and tiered rates with affiliate teams.
            Each partner should be able to check their own payout without seeing another partner’s terms.
          </p>
        </div>
      </section>
      <div className="tour-footer">
        <Link className="link" href="/demo">
          Try the demo without a wallet
        </Link>
        <Link className="link" href="/demo/practice">
          Run a test campaign
        </Link>
      </div>
    </main>
  );
}
