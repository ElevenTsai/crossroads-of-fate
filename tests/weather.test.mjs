import assert from 'node:assert/strict';
import test from 'node:test';
import { createWeather } from '../src/weatherClient.cjs';
import { createFortune } from '../server/fortune.cjs';

const coords = '31.2,121.5';
test('仅接受粗略网格，拒绝精确坐标、城市或无效参数', async () => {
  const weather = createWeather(async () => {
    throw Error('unexpected request');
  });
  for (const grid of ['上海', '31.22222,121.45806', '91.0,181.0', undefined])
    assert.equal(await weather(grid), undefined);
});

test('天气缓存最多十分钟，超过半小时或异常的数据不显示', async () => {
  let time = 10000000,
    calls = 0;
  const current = { temperature_2m: 13.6, weather_code: 63, time: time / 1000 };
  const weather = createWeather(
    async () => {
      calls++;
      return { current };
    },
    () => time,
  );
  assert.deepEqual(await weather(coords), {
    kind: 'rain',
    temperature: 14,
    label: '有雨',
    at: time,
  });
  time += 599999;
  await weather(coords);
  assert.equal(calls, 1);
  time += 1;
  current.weather_code = 95;
  assert.equal((await weather(coords)).kind, 'storm');
  time += 1200000;
  assert.equal(await weather(coords), undefined);
  current.time = time / 1000;
  current.weather_code = 999;
  assert.equal(await weather(coords), undefined);
  await assert.rejects(
    createWeather(async () => {
      throw Error('offline');
    })(coords),
    /offline/,
  );
});

test('天气标签隔离文案缓存，模型只接收固定天气描述', async () => {
  let time = 0;
  const prompts = [];
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    request: async (_, opts) => {
      prompts.push(JSON.parse(opts.body).messages[0].content);
      return Response.json({ choices: [{ message: { content: '小岔招呼你吃饭啦！' } }] });
    },
  });
  for (const tag of ['上海', 'rain:extra', 'constructor', 'unknown'])
    assert.equal(await fortune('noon-first:' + tag), undefined);
  await fortune('noon-first:rain');
  time += 3000;
  await fortune('noon-first:clear');
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /当前天气为有雨/);
  assert.match(prompts[1], /当前天气为晴/);
});

test('手动搜索使用城市服务，返回的坐标只保留一位小数', async () => {
  const weather = createWeather(async (url) => {
    assert.equal(new URL(url).hostname, 'geocoding-api.open-meteo.com');
    return { results: [{ id: 1, name: '上海', latitude: 31.22222, longitude: 121.45806 }] };
  });
  assert.equal(await weather(undefined, '上海&count=99'), undefined);
  assert.deepEqual(await weather(undefined, '上海'), [
    { id: 1, name: '上海', region: '', grid: '31.2,121.5' },
  ]);
});

test('日出进入白天，日落进入夜晚，不依赖设备时区和天气刷新', async () => {
  const { isNight } = await import('../src/daylight.ts');
  const weather = createWeather(
    async (url) => {
      const query = new URL(url).searchParams;
      assert.equal(query.get('timezone'), 'auto');
      assert.equal(query.get('daily'), 'sunrise,sunset');
      return {
        current: { temperature_2m: 10, weather_code: 0, time: 1200, is_day: 1 },
        daily: { sunrise: [1000], sunset: [2000] },
      };
    },
    () => 1200000,
  );
  const report = await weather(coords);
  assert.equal(isNight(999999, report), true);
  assert.equal(isNight(1000000, report), false);
  assert.equal(isNight(1999999, report), false);
  assert.equal(isNight(2000000, report), true);
  assert.equal(isNight(0, { isDay: false }), true);
  assert.equal(isNight(0), false);
});

test('手机直连天气接口，取消后的请求不写入缓存', async () => {
  const ctrl = new AbortController();
  let calls = 0;
  const weather = createWeather(
    async (url, signal) => {
      assert.equal(new URL(url).origin, 'https://api.open-meteo.com');
      calls++;
      if (calls === 1) ctrl.abort();
      return { current: { time: 1000, temperature_2m: 20, weather_code: 0 } };
    },
    () => 1000000,
  );
  assert.equal(await weather(coords, undefined, ctrl.signal), undefined);
  assert.equal((await weather(coords)).kind, 'clear');
  assert.equal(calls, 2);
});
