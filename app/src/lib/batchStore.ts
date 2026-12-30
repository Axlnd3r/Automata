import { keccak256, toHex, type Hex } from "viem";
import type { KeyValueStore, Registration } from "./registrations";
import { HttpError } from "./http";
import { MAX_BATCH_IDS } from "./aggregate";

export interface Reservation {
  ids: string[];
  epoch: number;
  calls: Hex[];
}

export interface RegistrationSheet {
  registrations: Registration[];
  reservation?: Reservation;
}

const ACTIVE = "@active";
const conflict = () => new HttpError("The batch changed. Reload registrations and reconcile the reserved epoch.", 409);

// Keep metadata in the registration hash. One HSET commits both the receipt and every row.
// Comparing the original strings prevents stale verifications from undoing a completed batch.
const CAS = `
local updates = {}
for _, change in ipairs(cjson.decode(ARGV[1])) do
  if redis.call('HGET', KEYS[1], change[1]) ~= change[2] then return 0 end
  if change[3] then
    updates[#updates + 1] = change[1]
    updates[#updates + 1] = change[3]
  end
end
redis.call('HSET', KEYS[1], unpack(updates))
return 1
`;

async function snapshot(store: KeyValueStore, id: bigint) {
  const key = `reg:${id}`;
  const raw = (await store.hgetall(key)) ?? {};
  if (Array.isArray(raw) && raw.length % 2 !== 0) {
    throw new HttpError("Redis returned an incomplete registration. Reload the list and try again.", 502);
  }
  const fields = new Map<string, string>();
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 2) fields.set(raw[i], raw[i + 1]);
  } else {
    for (const [name, value] of Object.entries(raw)) fields.set(name, String(value));
  }
  const changes: [string, string | false, string | false][] = [];
  function change(name: string, next?: string) {
    changes.push([name, fields.get(name) ?? false, next ?? false]);
  }
  async function commit() {
    const result = await store.eval(CAS, [key], [JSON.stringify(changes)]);
    if (String(result) !== "1") throw conflict();
  }
  const rows = new Map<string, Registration>();
  for (const [name, value] of fields) {
    if (!name.startsWith("@")) rows.set(name, JSON.parse(value) as Registration);
  }
  const active = fields.get(ACTIVE);
  const reservation = active ? (JSON.parse(active) as Reservation) : undefined;
  const registrations = [...rows.values()].sort((a, b) => a.createdAt - b.createdAt);
  return { change, commit, fields, rows, registrations, reservation };
}

export async function registrationSheet(store: KeyValueStore, id: bigint): Promise<RegistrationSheet> {
  const { registrations, reservation } = await snapshot(store, id);
  return { registrations, reservation };
}

export async function listRegistrations(store: KeyValueStore, id: bigint) {
  return (await registrationSheet(store, id)).registrations;
}

function validate(ids: string[]) {
  if (!ids.length || ids.length > MAX_BATCH_IDS || new Set(ids).size !== ids.length) {
    throw new HttpError("Select between 1 and 1000 distinct registrations.", 400);
  }
}

export async function verifyRegistrations(store: KeyValueStore, id: bigint, ids: string[]) {
  validate(ids);
  const db = await snapshot(store, id);
  for (const key of ids) {
    const row = db.rows.get(key);
    if (!row) throw new HttpError(`Registration ${key} does not exist in this campaign.`, 400);
    if (row.status !== "pending") throw conflict();
    db.change(key, JSON.stringify({ ...row, status: "verified" }));
  }
  await db.commit();
  return listRegistrations(store, id);
}

function samePlan(active: Reservation, ids: string[], epoch: number) {
  return active.epoch === epoch && active.ids.length === ids.length && active.ids.every((x, i) => x === ids[i]);
}

/** A retry may refresh its proof but never move these IDs to another epoch. */
export async function reserveBatch(
  store: KeyValueStore,
  id: bigint,
  ids: string[],
  epoch: number,
  digest: Hex,
  previous?: Hex,
): Promise<Reservation> {
  validate(ids);
  const db = await snapshot(store, id);
  const active = db.reservation;
  if (db.fields.has("@epoch:" + epoch)) throw conflict();
  db.change("@epoch:" + epoch);
  if (active) {
    if (!samePlan(active, ids, epoch) || !previous || previous !== active.calls.at(-1)) throw conflict();
  } else if (previous) throw conflict();
  for (const key of ids) {
    if (db.rows.get(key)?.status !== "verified") throw conflict();
    db.change(key);
  }
  const next = { ids, epoch, calls: [...(active?.calls ?? []), digest] };
  db.change(ACTIVE, JSON.stringify(next));
  await db.commit();
  return next;
}

/** Called only after the API authenticates the verifier and checks the mined call and event. */
export async function markBatched(
  store: KeyValueStore,
  id: bigint,
  ids: string[],
  epoch: number,
  hash: Hex,
  digest: Hex,
) {
  validate(ids);
  const db = await snapshot(store, id);
  const marker = "@epoch:" + epoch;
  const proof = JSON.stringify({ hash: hash.toLowerCase(), digest, selection: keccak256(toHex(JSON.stringify(ids))) });
  const done = db.fields.get(marker);
  if (done) {
    if (done === proof) return db.registrations;
    throw new HttpError(`Epoch ${epoch} has already been recorded.`, 409);
  }
  if (!db.reservation || !samePlan(db.reservation, ids, epoch) || !db.reservation.calls.includes(digest)) {
    throw conflict();
  }
  for (const key of ids) {
    const row = db.rows.get(key);
    if (row?.status !== "verified") throw conflict();
    db.change(key, JSON.stringify({ ...row, status: "batched", epoch }));
  }
  db.change(ACTIVE, "");
  db.change(marker, proof);
  try {
    await db.commit();
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 409) throw error;
    const refreshed = await snapshot(store, id);
    if (refreshed.fields.get(marker) !== proof) throw error;
    return refreshed.registrations;
  }
  return listRegistrations(store, id);
}
