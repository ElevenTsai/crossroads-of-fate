import assert from 'node:assert/strict';
import test from 'node:test';
import { arrows, marker, remapRoads, signLayout } from '../src/roads.ts';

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

test('七种街景的路牌在小屏、长屏和平板竖屏上可点、不重叠，远小近大', () => {
  for (const [w, h] of [
    [320, 242],
    [375, 350],
    [390, 500],
    [430, 601],
    [768, 633],
    [1024, 880],
  ]) {
    for (let n = 1; n <= 7; n++) {
      const frame = (arrow) => signLayout(n, arrow, w, h, Math.max(h + 132, (w * 1315) / 1196));
      const signs = Array.from(arrows[n], frame);
      for (const [index, s] of signs.entries()) {
        assert.ok(s.left >= 0 && s.left + s.width <= w && s.top >= 0 && s.top + s.height <= h);
        assert.ok(s.width >= 44 && s.height >= 44, JSON.stringify({ w, h, n, s }));
        for (const other of signs.slice(0, index)) {
          assert.ok(
            s.left + s.width <= other.left ||
              other.left + other.width <= s.left ||
              s.top + s.height <= other.top ||
              other.top + other.height <= s.top,
            JSON.stringify({ w, h, n, s, other }),
          );
        }
      }
      if (n >= 4) {
        assert.ok(frame('↑').width < frame('←').width);
        assert.ok(frame('←').width < frame(arrows[n][3]).width);
      }
    }
  }
});
