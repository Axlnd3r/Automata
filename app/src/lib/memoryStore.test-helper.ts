import type { KeyValueStore } from "./registrations";

/** In-memory stand-in for the Redis commands in KeyValueStore. Test use only; TTLs are ignored. */
export function memoryStore(): KeyValueStore & { dump: () => Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    dump: () => data,
    async eval(_script, [key], [input, , increment]) {
      if (key.startsWith("rl:")) {
        const next = Number(data.get(key) ?? 0) + Number(increment);
        data.set(key, next);
        return [next, Number(input)];
      }
      const hash = (data.get(key) as Record<string, string> | undefined) ?? {};
      const changes = JSON.parse(input) as [string, string | false, string | false][];
      if (changes.some(([name, expected]) => (hash[name] ?? false) !== expected)) return 0;
      const next = { ...hash };
      for (const [name, , value] of changes) if (value !== false) next[name] = value;
      data.set(key, next);
      return 1;
    },
    async hset(key, kv) {
      const hash = (data.get(key) as Record<string, string> | undefined) ?? {};
      const added = Object.keys(kv).filter((k) => !(k in hash)).length;
      data.set(key, { ...hash, ...kv });
      return added;
    },
    async hgetall(key) {
      return (data.get(key) as Record<string, string> | undefined) ?? null;
    },
    async lpush(key, ...elements) {
      const list = (data.get(key) as string[] | undefined) ?? [];
      data.set(key, [...elements.reverse(), ...list]);
      return list.length + elements.length;
    },
    async lrange(key, start, stop) {
      return ((data.get(key) as string[] | undefined) ?? []).slice(start, stop + 1);
    },
    async set(key, value, opts) {
      if ("nx" in opts && data.has(key)) return null;
      data.set(key, value);
      return "OK";
    },
    async getdel(key) {
      const value = data.get(key) ?? null;
      data.delete(key);
      return value;
    },
  };
}
