import { Suspense } from "react";
import { RegistrationForm } from "./RegistrationForm";

export default function MockEventPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading the event…</p>}>
      <RegistrationForm />
    </Suspense>
  );
}
