import assert from 'node:assert/strict';
import test from 'node:test';
import { pool, setSkipped, tickets, weight } from '../src/engine.ts';
import { interpret } from '../src/intent.ts';
import { createFortune } from '../server/fortune.cjs';

const shop = (id, name, road, tags) => ({ id, name, road, tags, enabled: true });
const a = shop('a', '拉面', 0);
const b = shop('b', '小饭馆', 0, ['cheap', 'near']);
const c = shop('c', '平价便当', 1);
const d = shop('d', '沙拉', null);
const list = { shops: [a, b, c, d], roads: ['园区里', '商业街'], avoid: 1 };
const round = { blocked: [], skipped: [] };

test('暂停整条路再单独恢复一家，其余仍然跳过，不修改清单', () => {
  const next = setSkipped(list, round, 0, true);
  assert.deepEqual(pool(list, [], next), [c, d]);
  const partial = setSkipped(list, next, 0, false, b);
  assert.deepEqual(pool(list, [], partial), [b, c, d]);
  assert.deepEqual(pool(list, [], setSkipped(list, partial, 0, false)), list.shops);
  assert.deepEqual(setSkipped(list, partial, 0, true, b), next);
  assert.deepEqual(pool(list, [], setSkipped(list, partial, null, true, d)), [b, c]);
  assert.deepEqual(pool(list, [], round), list.shops);
});
test('定向抽取仅在该方向放宽历史，跳过和严格心愿不可放宽', () => {
  const history = [{ shop: b, at: 0 }];
  const strict = { ...round, wishes: ['noNoodles'] };
  assert.deepEqual(pool(list, history, strict), [c, d]);
  assert.deepEqual(pool(list, history, strict, 0), [b]);
  assert.deepEqual(pool(list, history, { ...strict, skipped: ['b'] }, 0), []);
  assert.deepEqual(pool(list, [], { ...strict, wishes: ['noNoodles', 'inside'] }), [b]);
  assert.deepEqual(pool(list, [], { ...strict, wishes: ['inside'] }, 1), []);
});
test('避开昨天按本地自然日处理，与换口味设置独立', () => {
  const now = new Date(2026, 0, 1, 9).getTime();
  const history = [a, b, c].map((shop, i) => ({ shop, at: new Date(2026, 0, 1 - i, 0).getTime() }));
  assert.deepEqual(
    pool({ ...list, avoid: 0 }, history, { ...round, wishes: ['yesterday'] }, undefined, now),
    [a, c, d],
  );
});
test('偏好每项加一张签，无价格、距离依据不加签', () => {
  assert.deepEqual(tickets(list.shops), list.shops);
  assert.deepEqual(tickets(list.shops, ['cheap', 'near']), [a, b, b, b, c, c, d]);
  assert.equal(weight(a, ['cheap', 'near']), 1);
  assert.equal(weight(b, ['cheap', 'cheap']), 2);
});
test('本地理解口语和否定，不吃面包不会被当成不吃面', () => {
  assert.deepEqual(interpret('今天不想吃面，也不想太贵'), ['cheap', 'noNoodles']);
  assert.deepEqual(interpret('不想出园区，下午有会'), ['fast', 'inside']);
  assert.deepEqual(interpret('不想吃面包'), []);
  assert.deepEqual(interpret('不想吃辣，不想吃肉'), []);
});
test('AI 心愿只接收短句，返回白名单标签，共享模型请求限额，不记录原文', async () => {
  let calls = 0;
  const metrics = [];
  const fortune = createFortune({
    key: 'test',
    now: () => 0,
    report: (m) => metrics.push(m),
    request: async (_, opts) => {
      calls++;
      const body = JSON.parse(opts.body);
      assert.equal(body.messages[1].content, '想吃便宜的');
      return Response.json({
        choices: [{ message: { content: '["cheap","cheap","constructor","evil",5]' } }],
      });
    },
  });
  for (const invalid of [null, '', '  ', 'x'.repeat(101), {}])
    assert.equal(await fortune.interpret(invalid), undefined);
  assert.deepEqual(await fortune.interpret('想吃便宜的'), ['cheap']);
  assert.equal(await fortune('noon-first'), undefined);
  assert.equal(calls, 1);
  assert.deepEqual(metrics, [{ mode: 'wish', ms: 0, ok: true }]);
});
