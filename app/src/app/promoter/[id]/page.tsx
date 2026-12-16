import { Suspense } from "react";
import { PromoterCampaign } from "./PromoterCampaign";

export default function PromoterCampaignPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading campaign…</p>}>
      <PromoterCampaign />
    </Suspense>
  );
}
