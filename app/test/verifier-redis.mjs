// Linux/macOS only. A private Unix socket keeps the test separate from every running database.
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rmdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: ['app/src/lib/batchStore.ts'],
  platform: 'node',
  bundle: true,
  write: false,
});
const mod = {};
new Function('module', 'require', outputFiles[0].text)(mod, createRequire(import.meta.url));
const { verifyRegistrations, registrationSheet, reserveBatch, markBatched } = mod.exports;
const dir = await mkdtemp(join(tmpdir(), 'automata-batch-'));
const socket = join(dir, 'test.sock');
const server = spawn(
  'redis-server',
  ['--port', '0', '--unixsocket', socket, '--unixsocketperm', '700', '--save', '', '--appendonly', 'no', '--dir', dir],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
const report = (s) => process.stdout.write(s + '\n');

async function redis(args, payload) {
  const task = spawn('redis-cli', ['-s', socket, '--json', ...(payload ? ['-x'] : []), ...args]);
  let text = '';
  task.stdout.on('data', (b) => {
    text += b;
  });
  task.stdin.end(payload);
  const [code] = await once(task, 'close');
  if (code !== 0) throw new Error('Redis CLI failed. Check that redis-server and redis-cli are on PATH.');
  return JSON.parse(text);
}
const store = {
  hgetall: (key) => redis(['HGETALL', key]),
  eval: (script, [key], [changes]) => redis(['EVAL', script, '1', key], changes),
};
const digest = '0x' + '1'.repeat(64);
const tx = '0x' + '2'.repeat(64);
try {
  await once(server, 'spawn');
  for (let i = 0; i < 50; i++) {
    try {
      if ((await redis(['PING'])) === 'PONG') break;
    } catch (error) {
      if (i === 49) throw error;
    }
    await delay(50);
  }
  for (const n of [5, 1000]) {
    const id = BigInt(n);
    const ids = Array.from({ length: n }, (_, i) => String(i + 1).padStart(36, '0'));
    const rows = ids.map((key, i) => [
      key,
      JSON.stringify({
        id: key,
        promoter: '0x' + '1'.repeat(40),
        displayName: 'Guest ' + i,
        createdAt: 1000 + i,
        status: 'pending',
      }),
    ]);
    await redis(
      [
        'EVAL',
        "for _,v in ipairs(cjson.decode(ARGV[1])) do redis.call('HSET',KEYS[1],v[1],v[2]) end return 1",
        '1',
        'reg:' + n,
      ],
      JSON.stringify(rows),
    );
    await verifyRegistrations(store, id, ids);
    const reserve = () => reserveBatch(store, id, ids, 1, digest);
    const attempts = await Promise.allSettled([reserve(), reserve()]);
    assert.equal(attempts.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(attempts.find((r) => r.status === 'rejected').reason.status, 409);
    assert.deepEqual((await registrationSheet(store, id)).reservation.ids, ids);
    const interrupted = {
      ...store,
      eval: async () => {
        throw new Error('Redis offline');
      },
    };
    await assert.rejects(markBatched(interrupted, id, ids, 1, tx, digest), /offline/);
    await assert.rejects(reserveBatch(store, id, ids, 2, digest), { status: 409 });
    const finish = () => markBatched(store, id, ids, 1, tx, digest);
    const [left, right] = await Promise.all([finish(), finish()]);
    assert.equal(left.length, n);
    assert.deepEqual(left, right);
    assert.deepEqual(await finish(), left);
    assert.ok(left.every((r) => r.status === 'batched' && r.epoch === 1));
    assert.equal((await registrationSheet(store, id)).reservation, undefined);
    await assert.rejects(reserveBatch(store, id, ids, 2, digest), { status: 409 });
    report(
      n + ' rows · one reservation, write interrupted, concurrent confirmations and retry identical, reuse blocked',
    );
  }
} finally {
  if (server.exitCode === null && server.pid) {
    const done = once(server, 'exit');
    server.kill('SIGTERM');
    await done;
  }
  await rmdir(dir);
}
