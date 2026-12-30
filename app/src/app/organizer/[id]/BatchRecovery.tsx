import { isHash } from "viem";
import type { Reservation } from "@/lib/batchStore";

interface Props {
  batch: Reservation;
  hash: string;
  setHash: (hash: string) => void;
  onConfirm: () => void;
  onResend?: () => void;
}

export function BatchRecovery({ batch, hash, setHash, onConfirm, onResend }: Props) {
  return (
    <section className="card flex flex-col gap-2 text-sm">
      <h2>Recover epoch {batch.epoch}</h2>
      <p>
        Reserved signups: {batch.ids.length}. Check your wallet first. Confirming an existing receipt never sends
        another transaction.
      </p>
      <input
        className="input"
        aria-label="Batch transaction hash"
        value={hash}
        placeholder="Original transaction hash (0x…)"
        onChange={(e) => setHash(e.target.value.trim())}
      />
      <button type="button" className="btn w-fit" disabled={!isHash(hash)} onClick={onConfirm}>
        Retry marking as batched
      </button>
      {onResend && (
        <>
          <p>
            Only retry sending if the wallet request was rejected or the transaction reverted. A second pending
            transaction may cost gas.
          </p>
          <button type="button" className="btn w-fit" onClick={onResend}>
            Retry reserved epoch {batch.epoch}
          </button>
        </>
      )}
    </section>
  );
}
