import type { Metadata } from "next";
import Link from "next/link";
import { ReceiptWalkthrough } from "./ReceiptWalkthrough";
import "../tour.css";

export const metadata: Metadata = { title: "Try a claim without a wallet · Automata" };

export default function DemoPage() {
  return (
    <main className="tour">
      <div className="tour-heading">
        <p className="telemetry">Campaign #4 / BSC testnet / No wallet</p>
        <h1>Trace a commission.</h1>
        <p>
          Three promoters shared one budget. Can you check how the vault handled a claim while the amounts stay
          encrypted?
        </p>
        <p>Follow the saved testnet records. No signatures or transactions.</p>
      </div>
      <ReceiptWalkthrough />
      <div className="tour-footer">
        <Link className="link" href="/demo/practice">
          Try it with two wallets
        </Link>
        <Link className="link" href="/vision">
          Why Automata?
        </Link>
      </div>
    </main>
  );
}
