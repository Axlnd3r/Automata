import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { configProblems } from "@/lib/contracts";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Automata",
  description:
    "Pay promoters per verified signup in stablecoins on BSC testnet. Amounts are encrypted with Zama FHE. Addresses and timing are public.",
};

function ConfigError() {
  return (
    <main>
      <h1 className="text-xl font-semibold">The app is not configured</h1>
      <p className="mt-2 text-sm text-muted">
        Fix these environment variables in <code className="font-mono">app/.env.local</code> (see{" "}
        <code className="font-mono">.env.example</code>), then restart the app.
      </p>
      <ul className="mt-4 list-disc pl-5 text-sm text-danger">
        {configProblems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    </main>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body>
        {configProblems.length > 0 ? (
          <ConfigError />
        ) : (
          <Providers>
            <SiteHeader />
            {children}
          </Providers>
        )}
      </body>
    </html>
  );
}
