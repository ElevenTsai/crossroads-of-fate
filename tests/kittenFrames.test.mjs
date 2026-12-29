import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { motions, sheet } from '../src/kittenFrames.ts';

const files = ['cat', 'cat-wave', 'cat-wash', 'cat-rice'];
test('每个姿势用四帧完成短动作，回到静止帧', () => {
  assert.equal(motions.length, files.length);
  for (const { feet, action, beat } of motions) {
    assert.equal(action[0], 0);
    assert.equal(action.at(-1), 0);
    assert.deepEqual([...new Set(action)].sort(), [0, 1, 2, 3]);
    assert.equal(feet.length, 4);
    assert.ok(beat > 0 && beat * action.length < 2000);
  }
});
test('原画尺寸与裁切一致，各帧脚掌位于对应象限', () => {
  files.forEach((file, i) => {
    const data = readFileSync(new URL('../assets/art/' + file + '.png', import.meta.url));
    assert.equal(data.readUInt32BE(16), sheet.width);
    assert.equal(data.readUInt32BE(20), sheet.height);
    motions[i].feet.forEach(([x, y], j) => {
      assert.equal(Math.floor((2 * x) / sheet.width), j % 2);
      assert.equal(Math.floor((2 * y) / sheet.height), Math.floor(j / 2));
      assert.ok(x >= sheet.footX && x + sheet.cellWidth - sheet.footX <= sheet.width);
      assert.ok(y + sheet.cellHeight - sheet.footY <= sheet.height);
    });
  });
});
