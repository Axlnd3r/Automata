"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { isAddress } from "viem";
import { postJson } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { parseCampaignId, shortHex } from "@/lib/format";

type Status = { phase: "idle" } | { phase: "sending" } | { phase: "done" } | { phase: "error"; message: string };

export function RegistrationForm() {
  const params = useParams<{ id: string }>();
  const ref = useSearchParams().get("ref") ?? "";
  const campaignId = parseCampaignId(params.id);
  const [status, setStatus] = useState<Status>({ phase: "idle" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (campaignId === undefined) return;
    const displayName = String(new FormData(event.currentTarget).get("displayName") ?? "");
    setStatus({ phase: "sending" });
    try {
      await postJson("/api/registrations", { campaignId: campaignId.toString(), promoter: ref, displayName });
      setStatus({ phase: "done" });
    } catch (error) {
      setStatus({ phase: "error", message: describeError(error, "Registration failed.") });
    }
  }

  const linkProblem =
    campaignId === undefined
      ? "This event link is broken: the campaign number is missing."
      : !isAddress(ref)
        ? "This link has no promoter reference. Ask the person who shared it for their referral link."
        : undefined;

  return (
    <main className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-x-16 lg:items-start">
      <div className="flex flex-col gap-4">
        <p className="w-fit rounded border border-warning px-2 py-0.5 text-xs font-medium text-warning">Mock event</p>
        <h1 className="text-xl font-semibold">Sign up for the event</h1>
        <p className="text-sm text-muted">
          This is a demo signup page for campaign #{campaignId?.toString() ?? "?"}. It stores only the display name you
          type, the promoter who referred you and the time. No email, no wallet needed.
        </p>
      </div>
      {linkProblem ? (
        <p className="text-sm text-danger" role="alert">
          {linkProblem}
        </p>
      ) : status.phase === "done" ? (
        <p className="card text-sm" role="status">
          You are registered. The organizer will verify your signup, and the promoter who referred you (
          <span className="font-mono">{shortHex(ref)}</span>) earns a commission once it is verified.
        </p>
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} className="card flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="displayName">
              Display name
            </label>
            <input id="displayName" name="displayName" className="input" maxLength={40} required />
            <p className="mt-1 text-xs text-muted">Use a nickname. Do not enter personal data.</p>
          </div>
          <p className="text-xs text-muted">
            Referred by <span className="font-mono">{shortHex(ref)}</span>
          </p>
          <button type="submit" className="btn btn-primary" disabled={status.phase === "sending"}>
            {status.phase === "sending" ? "Registering…" : "Register"}
          </button>
          {status.phase === "error" && (
            <p className="text-sm text-danger" role="alert">
              {status.message}
            </p>
          )}
        </form>
      )}
    </main>
  );
}
