import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dailyQuota, service } from '../server/service.cjs';

test('重启后仍限制每日模型调用和预取，次日重置', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'lunch-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'usage.json');
  const take = dailyQuota(path);
  for (let i = 0; i < 12; i++) assert.equal(take('day1', true), true);
  const resumed = dailyQuota(path);
  assert.equal(resumed('day1', true), false);
  for (let i = 12; i < 50; i++) assert.equal(resumed('day1', false), true);
  assert.equal(dailyQuota(path)('day1', false), false);
  assert.equal(resumed('day2', true), true);
});

test('代理只接受指定路径、方法和大小，限制单个来源', async (t) => {
  const server = service(async (_, res) => res.writeHead(204).end());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/fortune';
  assert.equal((await fetch(url + '/other')).status, 404);
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await fetch(url, { method: 'POST', body: 'x'.repeat(4097) })).status, 413);
  for (let i = 0; i < 30; i++) assert.equal((await fetch(url, { method: 'HEAD' })).status, 204);
  assert.equal((await fetch(url, { method: 'HEAD' })).status, 429);
  assert.equal(
    (await fetch(url, { method: 'HEAD', headers: { 'cf-connecting-ip': '192.0.2.10' } })).status,
    204,
  );
});
