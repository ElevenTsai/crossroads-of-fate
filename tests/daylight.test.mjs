import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultTheme, themeNight, validTime } from '../src/daylight.ts';

const at = (hour, minute = 0) => new Date(2026, 5, 4, hour, minute).getTime();

test('按地点切换，天气不可用时用已保存的本地时间', () => {
  const theme = { ...defaultTheme, nightStart: '19:10' };
  const sun = { sunrise: at(5), sunset: at(17), isDay: true };
  assert.equal(themeNight(at(17), theme, sun), true);
  assert.equal(themeNight(at(17), theme, { isDay: false }), true);
  assert.equal(themeNight(at(19, 9), theme), false);
  assert.equal(themeNight(at(19, 10), theme), true);
  assert.equal(themeNight(at(6), theme), false);
});

test('手动和定时模式独立于天气，跨午夜按分钟判断', () => {
  const theme = { mode: 'schedule', dayStart: '20:30', nightStart: '06:45' };
  assert.equal(themeNight(at(20, 29), theme), true);
  assert.equal(themeNight(at(20, 30), theme, { isDay: false }), false);
  assert.equal(themeNight(at(0), theme), false);
  assert.equal(themeNight(at(6, 45), theme), true);
  assert.equal(themeNight(at(10), { ...theme, mode: 'day' }, { isDay: false }), false);
  assert.equal(themeNight(at(10), { ...theme, mode: 'night' }, { isDay: true }), true);
});

test('时间只能是有效的 24 小时制时刻', () => {
  for (const time of ['00:00', '23:59', '06:07']) assert.ok(validTime(time));
  for (const time of ['24:00', '23:60', '5:01', '', '12:']) assert.ok(!validTime(time));
});
