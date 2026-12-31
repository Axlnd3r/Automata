import { MAX_BATCH_IDS } from "@/lib/aggregate";
import { shortHex } from "@/lib/format";
import type { Registration } from "@/lib/registrations";

interface Props {
  pending: Registration[];
  selected: Set<string>;
  setSelected: (ids: Set<string>) => void;
  locked: boolean;
  onVerify: () => void;
}

export function PendingSignups({ pending, selected, setSelected, locked, onVerify }: Props) {
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="font-medium">1. Verify signups ({pending.length} pending)</h2>
      {pending.length === 0 ? (
        <p className="text-sm text-muted">Nothing waiting for verification.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {pending.map((r) => (
            <li key={r.id}>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={selected.has(r.id)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(r.id);
                    else next.delete(r.id);
                    setSelected(next);
                  }}
                />
                <span>{r.displayName}</span>
                <span className="font-mono text-xs text-muted">via {shortHex(r.promoter)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="btn w-fit"
        disabled={selected.size === 0 || selected.size > MAX_BATCH_IDS || locked}
        onClick={onVerify}
      >
        Verify selected ({selected.size}
        {selected.size > MAX_BATCH_IDS && " · maximum 1000"})
      </button>
    </section>
  );
}
