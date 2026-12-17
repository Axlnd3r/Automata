import { Suspense } from "react";
import { AuditorCampaign } from "./AuditorCampaign";

export default function AuditorCampaignPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading campaign…</p>}>
      <AuditorCampaign />
    </Suspense>
  );
}
