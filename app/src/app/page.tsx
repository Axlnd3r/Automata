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

export default function Home() {
  return (
    <main className="flex flex-col gap-8">
      <section>
        <h1 className="text-2xl font-semibold">Pay promoters per verified signup, without publishing the amounts</h1>
        <p className="mt-2 max-w-2xl text-muted">
          On BSC, every stablecoin payout is readable by anyone. Automata computes commissions with Zama FHE, so rates,
          earnings and payouts stay encrypted onchain and only the right people can decrypt them.
        </p>
        <p className="mt-4 font-medium">Amounts are encrypted. Addresses and timing are public.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/organizer" className="btn btn-primary">
            Open the organizer dashboard
          </Link>
          <Link href="/public" className="btn">
            See what the public sees
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card">
          <h2 className="font-medium">Encrypted</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
            {ENCRYPTED.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2 className="font-medium">Public</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
            {PUBLIC.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <p className="text-xs text-muted">Runs on BSC testnet (chain 97) with test tokens only.</p>
    </main>
  );
}
