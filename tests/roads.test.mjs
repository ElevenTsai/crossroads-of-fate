import assert from 'node:assert/strict';
import test from 'node:test';
import { marker, remapRoads } from '../src/roads.ts';

test('路口方向与分类列表的编号', () => {
  for (const [index, signs] of ['↑', '←→', '↑←→', '↑←→↓', '↑←→↙↘', '↑←→↙↘↓', '↑←→↙↘↖↗'].entries()) {
    assert.equal(Array.from(signs, (_, i) => marker(index + 1, i)).join(''), signs);
  }
  assert.equal(marker(8, 7), '8');
  assert.equal(marker(12, 11), '12');
});

test('移除中间分类并新增时，原店铺和封路状态跟随保留的路牌', () => {
  const mapping = remapRoads([
    { origin: 0, paused: true },
    { origin: 2, paused: false },
    { origin: 3, paused: true },
    { origin: null, paused: true },
  ]);
  const roads = [0, 1, 2, 3, null].map(
    (road) => mapping.shop({ id: 'shop', name: '店', enabled: true, road }).road,
  );
  assert.deepEqual(roads, [0, null, 1, 2, null]);
  assert.deepEqual(mapping.blocked, [0, 2, 3]);
});
