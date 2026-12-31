// Exercise the production build on loopback. No storage, wallet or RPC calls are needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
  cwd: resolve('app'),
  stdio: ['ignore', 'pipe', 'inherit'],
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1',
    UPSTASH_REDIS_REST_URL: 'https://127.0.0.1:1',
    UPSTASH_REDIS_REST_TOKEN: 'offline',
  },
});

try {
  const base = await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('Local production server did not start.')), 30000);
    server.once('exit', () => {
      clearTimeout(timer);
      fail(new Error('Local Next.js process exited.'));
    });
    server.stdout.on('data', (chunk) => {
      const url = /http:\/\/127\.0\.0\.1:\d+/.exec(chunk.toString())?.[0];
      if (url) {
        clearTimeout(timer);
        ok(url);
      }
    });
  });
  for (const [path, expected] of [
    ['/', 200],
    ['/organizer/4', 200],
    ['/e/4', 200],
    ['/api/nonce', 400],
    ['/api/registrations?campaignId=4', 401],
  ]) {
    const res = await fetch(base + path, { redirect: 'error', signal: AbortSignal.timeout(15000) });
    assert.equal(res.status, expected, path);
    assert.match(res.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    if (path.startsWith('/api/')) assert.match(res.headers.get('cache-control') ?? '', /\bno-store\b/);
    await res.arrayBuffer();
    process.stdout.write('PASS HTTP ' + expected + ' ' + path + '\n');
  }
} finally {
  server.kill();
}
