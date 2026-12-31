import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

// Only single-key commands are supported. EVAL also includes a script and the number of keys.
const commands = new Set(['set', 'getdel', 'hset', 'hgetall', 'lpush', 'lrange', 'del', 'exists']);

export async function runWithUpstash(client, scenario, label) {
  const prefix = 'automata:test:' + randomUUID() + ':';
  const keys = new Set();
  const seen = new Set();
  function scoped(command) {
    const [name] = command;
    const script = name === 'eval' || name === 'evalsha';
    const index = script ? 3 : 1;
    if (script) {
      assert.equal(Number(command[2]), 1);
    } else {
      assert.ok(commands.has(name), 'Unexpected Redis command in verifier test.');
    }
    if (name === 'del' || name === 'exists') assert.equal(command.length, 2);
    const key = command[index];
    assert.equal(typeof key, 'string');
    keys.add(key);
    seen.add(name);
    return command.with(index, prefix + key);
  }

  client.use((request, next) => {
    const { body } = request;
    const pipeline = Array.isArray(body[0]);
    return next({ ...request, body: pipeline ? body.map(scoped) : scoped(body) });
  });
  process.stdout.write(`${label} using temporary key prefix ${prefix}\n`);
  try {
    await scenario();
    assert.ok(seen.has('eval') && seen.has('getdel') && seen.has('lrange'), 'Missing Redis integration checks.');
  } finally {
    try {
      for (const key of keys) await client.del(key);
      for (const key of keys) assert.equal(await client.exists(key), 0);
    } catch {
      throw new Error(`Check the test database and remove only keys starting with ${prefix} after restoring access.`);
    }
    process.stdout.write(`Verified cleanup of ${keys.size} test keys.\n`);
  }
}
