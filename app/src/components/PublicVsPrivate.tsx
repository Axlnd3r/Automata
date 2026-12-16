"use client";

import type { Hex } from "viem";
import { EncryptedValue } from "@/components/EncryptedValue";
import { shortHex } from "@/lib/format";

interface Row {
  label: string;
  handle: Hex | undefined;
  format: (value: bigint) => string;
}

/** The same values side by side: what the public sees onchain, and what this wallet can reveal. */
export function PublicVsPrivate({ rows }: { rows: Row[] }) {
  return (
    <section className="card">
      <div className="grid grid-cols-2 gap-4 border-b border-line pb-2 text-sm font-medium">
        <span>Public view</span>
        <span>Your view</span>
      </div>
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-2 items-start gap-4 border-b border-line py-1 last:border-0">
          <div className="py-2 text-sm">
            <span className="block text-muted">{row.label}</span>
            <span className="font-mono text-xs" title={row.handle}>
              {row.handle ? shortHex(row.handle) : "…"}
            </span>
          </div>
          <EncryptedValue label={row.label} handle={row.handle} format={row.format} />
        </div>
      ))}
    </section>
  );
}
