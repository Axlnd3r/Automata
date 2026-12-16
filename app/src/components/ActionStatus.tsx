import { txUrl } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import type { ActionState } from "@/lib/useTxAction";

const LABELS = {
  encrypting: "Encrypting in your browser…",
  "awaiting-signature": "Waiting for your wallet signature…",
  "pending-tx": "Transaction sent. Waiting for it to be mined…",
} as const;

function TxLink({ hash }: { hash: string }) {
  return (
    <a href={txUrl(hash)} target="_blank" rel="noreferrer" className="link font-mono">
      {shortHex(hash)}
    </a>
  );
}

/** Shows the current step of an action, with a BscScan link once a hash exists. */
export function ActionStatus({ state, doneMessage }: { state: ActionState; doneMessage: string }) {
  switch (state.phase) {
    case "idle":
      return null;
    case "encrypting":
    case "awaiting-signature":
      return (
        <p className="text-sm text-muted" role="status">
          {LABELS[state.phase]}
        </p>
      );
    case "pending-tx":
      return (
        <p className="text-sm text-muted" role="status">
          {LABELS["pending-tx"]} <TxLink hash={state.hash} />
        </p>
      );
    case "done":
      return (
        <div role="status">
          <p className="text-sm text-accent">
            {doneMessage} <TxLink hash={state.hash} />
          </p>
          {state.note && <p className="text-xs text-warning">{state.note}</p>}
        </div>
      );
    case "error":
      return (
        <p className="text-sm text-danger" role="alert">
          {state.message} {state.hash && <TxLink hash={state.hash} />}
        </p>
      );
  }
}
