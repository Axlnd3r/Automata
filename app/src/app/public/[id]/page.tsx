import { Suspense } from "react";
import { PublicCampaign } from "./PublicCampaign";

export default function PublicCampaignPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading campaign…</p>}>
      <PublicCampaign />
    </Suspense>
  );
}
