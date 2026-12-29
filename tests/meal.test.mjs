import assert from 'node:assert/strict';
import test from 'node:test';
import { meal, nextMeal } from '../src/meal.ts';

test('店名仅在本机分类，无匹配时沿用通用建议', () => {
  assert.equal(meal('兰州牛肉面').kind, 'beefnoodles');
  assert.equal(meal('周五去哪').kind, 'other');
  assert.match(meal('叉烧双拼').tip, /双拼/);
  assert.match(nextMeal('兰州牛肉面', '重庆小面'), /上次/);
  assert.doesNotMatch(nextMeal('兰州牛肉面'), /上次/);
});
