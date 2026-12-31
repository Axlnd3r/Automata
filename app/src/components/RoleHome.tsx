"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Address } from "viem";
import { RequireWallet } from "./RequireWallet";

const steps = {
  Organizer: [
    "Set referral and claim deadlines.",
    "Add promoters and encrypt their rates.",
    "Fund the campaign and verify signups.",
  ],
  Promoter: [
    "Share your personal referral link.",
    "Reveal your rate and verified referrals.",
    "Claim your commission before the deadline.",
  ],
  Auditor: [
    "Open a campaign that grants you access.",
    "Compare total funding, payouts and budget.",
    "Review individual rates with full access.",
  ],
};

type Props = {
  role: keyof typeof steps;
  description: string;
  children: (account: Address) => ReactNode;
};

export function RoleHome({ role, description, children }: Props) {
  return (
    <main className="role-home flex flex-col gap-6">
      <h1>{role}</h1>
      <RequireWallet
        disconnected={
          <div className="role-guide">
            <ol>
              {steps[role].map((step, index) => (
                <li key={step}>
                  <span className="telemetry" aria-hidden="true">
                    0{index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <div className="role-entry">
              <p className="telemetry">BSC testnet / Chain 97</p>
              <p>Connect a wallet with the button at the top to continue.</p>
              {role === "Organizer" && (
                <Link className="link" href="/demo/practice">
                  Follow the two-wallet guide
                </Link>
              )}
              <Link className="link" href="/public">
                Browse campaigns without a wallet
              </Link>
            </div>
          </div>
        }
      >
        {(account) => (
          <>
            <p>{description}</p>
            {children(account)}
          </>
        )}
      </RequireWallet>
    </main>
  );
}
