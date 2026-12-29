import assert from 'node:assert/strict';
import test from 'node:test';
import { createAdviceCache, period, rankedKinds } from '../src/adviceCache.ts';

test('按候选数量优先预取并去重，时段按手机当地时间切换', () => {
  assert.deepEqual(rankedKinds(['salad', 'other', 'salad', 'bowl', 'other', 'other']), [
    'other',
    'salad',
    'bowl',
  ]);
  assert.deepEqual(
    [4, 5, 11, 14, 18, 22].map((hour) => period(new Date(2026, 1, 1, hour).getTime())),
    ['night', 'morning', 'noon', 'afternoon', 'evening', 'night'],
  );
});

test('手机只取对应情境的建议，轮换且过期不复用，失败短暂退避', () => {
  let time = 0;
  const cache = createAdviceCache(() => time);
  const context = 'noon-first:rain';
  const kinds = ['salad', 'noodles'];
  cache.store(context, kinds, { salad: { lines: ['第一条', '第二条'], ttl: 1200000 } });
  assert.deepEqual(cache.missing(context, kinds), []);
  assert.equal(cache.take('noon-first:storm', 'salad'), undefined);
  assert.equal(cache.take(context, 'noodles'), undefined);
  assert.equal(cache.take(context, 'salad'), '第一条');
  assert.equal(cache.take(context, 'salad'), '第二条');
  assert.equal(cache.take(context, 'salad'), '第一条');
  time = 300001;
  assert.deepEqual(cache.missing(context, kinds), ['noodles']);
  time = 1200000;
  assert.equal(cache.take(context, 'salad'), undefined);
  assert.deepEqual(cache.missing(context, kinds), kinds);
});
