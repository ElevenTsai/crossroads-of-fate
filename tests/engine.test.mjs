import assert from 'node:assert/strict';
import test from 'node:test';
import { draw, pool } from '../src/engine.ts';

const a = { id: 'a', name: '面馆', road: 0, enabled: true };
const b = { id: 'b', name: '砂锅', road: 1, enabled: true };
const c = { id: 'c', name: '米线', road: 1, enabled: true };
const d = { id: 'd', name: '食堂', road: null, enabled: true };
const list = { id: 'x', name: '午饭', roads: ['过天桥', '美食巷'], shops: [a, b, c, d], avoid: 1 };
const round = { blocked: [], skipped: [] };
const visits = (...shops) => shops.map((shop, i) => ({ shop, at: 1000 - i }));

test('only enabled shops on open roads participate, and unassigned shops still count', () => {
  const shops = [a, b, { ...c, enabled: false }, d];
  assert.deepEqual(pool({ ...list, shops }, [], { blocked: [0], skipped: ['b'] }), [d]);
});

test('pure random ignores history, honors explicit skips and allows repeats', () => {
  const options = pool({ ...list, avoid: 0 }, visits(a), { blocked: [1], skipped: ['d'] });
  assert.deepEqual(options, [a]);
  assert.equal(
    draw(options, () => 0),
    a,
  );
});

test('avoid the latest N confirmed choices by stable id despite name or road edits', () => {
  const history = visits({ ...a, name: '旧店名', road: 1 }, c, d);
  assert.deepEqual(pool(list, history, round), [b, c, d]);
  assert.deepEqual(pool({ ...list, avoid: 2 }, history, round), [b, d]);
  assert.deepEqual(pool({ ...list, avoid: 3 }, history, round), [b]);
});

test('relax the oldest confirmation first even when visit ids repeat', () => {
  const history = visits(a, b, a);
  const filtered = { blocked: [], skipped: ['c', 'd'] };
  assert.deepEqual(pool({ ...list, avoid: 3 }, history, filtered), [b]);
  assert.deepEqual(history, visits(a, b, a));
  assert.deepEqual(filtered.skipped, ['c', 'd']);
});

test('fallback can expose the last confirmed shop only if no alternative survives', () => {
  const filtered = { blocked: [1], skipped: ['d'] };
  const history = visits(a, b, d);
  assert.deepEqual(pool({ ...list, avoid: 3 }, history, filtered), [a]);
  const shops = [{ ...a, enabled: false }, b, c, d];
  assert.deepEqual(pool({ ...list, shops, avoid: 3 }, history, filtered), []);
});

test('empty and singleton pools consume no random values', () => {
  assert.deepEqual(pool({ ...list, shops: [] }, [], round), []);
  assert.equal(draw([], assert.fail), undefined);
  assert.equal(draw([d], assert.fail), d);
});

test('sampling selects shops directly, with equal weight across different roads', () => {
  const options = pool(list, [], round);
  const samples = [0, 1, 2, 3, 4294967292, 4294967293, 4294967294, 4294967295];
  assert.deepEqual(
    samples.map((n) => draw(options, () => n)),
    [a, b, c, d, a, b, c, d],
  );
});

test('reject incomplete groups at the top of uint32 range', () => {
  for (const size of [3, 5, 7, 13]) {
    const shops = Array.from({ length: size }, (_, index) => ({ ...a, id: String(index) }));
    const limit = Math.floor(2 ** 32 / size) * size;
    const samples = [limit, 4294967295, limit - 1];
    assert.equal(
      draw(shops, () => samples.shift()),
      shops.at(-1),
    );
    assert.equal(samples.length, 0);
  }
});

test('malformed sources cannot produce an invalid index or an endless retry', () => {
  for (const bad of [-1, 0.25, NaN, Infinity, 2 ** 32]) {
    assert.throws(() => draw([a, b], () => bad), RangeError);
  }
});
