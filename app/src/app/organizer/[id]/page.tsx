import { Suspense } from "react";
import { CampaignManager } from "./CampaignManager";

export default function CampaignPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading campaign…</p>}>
      <CampaignManager />
    </Suspense>
  );
}
