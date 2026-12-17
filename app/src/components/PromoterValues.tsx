"use client";

import type { Address } from "viem";
import { EncryptedValue } from "@/components/EncryptedValue";
import { usePromoterHandles } from "@/lib/campaign";
import { shortHex, tokenFormatter } from "@/lib/format";

interface PromoterValuesProps {
  id: bigint;
  promoters: readonly Address[];
  decimals: number | undefined;
}

/** Each promoter's encrypted rate, unpaid referrals and payouts, revealable by whoever the ACL allows. */
export function PromoterValues({ id, promoters, decimals }: PromoterValuesProps) {
  const { handles } = usePromoterHandles(id, promoters);
  const format = tokenFormatter(decimals);
  if (promoters.length === 0) return <p className="text-sm text-muted">No promoters yet.</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {promoters.map((promoter) => {
        const h = handles.get(promoter);
        return (
          <li key={promoter} className="card">
            <p className="font-mono text-sm" title={promoter}>
              {shortHex(promoter)}
            </p>
            <div className="divide-y divide-line">
              <EncryptedValue label="Rate per signup" handle={h?.rate} format={format} />
              <EncryptedValue label="Referrals not yet paid" handle={h?.pending} format={(v) => v.toString()} />
              <EncryptedValue label="Paid so far" handle={h?.paid} format={format} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
