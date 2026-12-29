import assert from 'node:assert/strict';
import test from 'node:test';
import { rainSurface } from '../src/rainSurface.ts';

test('高分屏的降水画布限制物理像素，缩放后仍覆盖原来的区域', () => {
  for (const [w, h, dpr] of [
    [728, 1742, 3],
    [1240, 2580, 2],
    [1080, 600, 4],
    [320, 640, 1],
  ]) {
    const { width, height, scale } = rainSurface(w, h, dpr);
    assert.ok(Math.ceil(Math.max(width, height) * dpr - 1e-8) <= 2048);
    assert.ok(Math.abs(width * scale - w) < 1e-8 && Math.abs(height * scale - h) < 1e-8);
    assert.ok(scale >= 1);
  }
});
