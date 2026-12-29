import assert from 'node:assert/strict';
import test from 'node:test';
import { createFortune } from '../server/fortune.cjs';

const line = '喵，跟上我的小爪子去吃饭吧！';
const response = (content) => Response.json({ choices: [{ message: { content } }] });

test('校验时段和重抽标记，复用短期响应并限制调用次数', async () => {
  let time = 0;
  let calls = 0;
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    request: async (_, options) => {
      calls++;
      assert.equal(JSON.parse(options.body).model, 'deepseek-flash');
      return response(line);
    },
  });
  assert.equal(await fortune('noon-first 自定义店名'), undefined);
  assert.equal(await fortune('noon-first'), line);
  assert.equal(await fortune('noon-again'), undefined);
  assert.equal(await fortune('noon-first'), line);
  assert.equal(calls, 1);
  for (let i = 0; i < 50; i++) {
    time += 31000;
    await fortune('night-again');
  }
  assert.equal(calls, 50);
  time += 86400000;
  assert.equal(await fortune('night-again'), line);
});

test('没有密钥、上游出错或输出不合规时不显示 AI 文案', async () => {
  assert.equal(await createFortune()('noon-first'), undefined);
  for (const result of [
    new Response(null, { status: 429 }),
    response('保证营业喵喵！'),
    response('https://example.org'),
    response('长'.repeat(80) + '！'),
  ]) {
    assert.equal(
      await createFortune({ key: 'test', request: async () => result })('noon-first'),
      undefined,
    );
  }
});

test('只用预设餐饮类别生成建议，缓存按类别隔离', async () => {
  let time = 0;
  const prompts = [];
  const advice = '可以试试牛肉面，辣油单放，再搭一碟清爽的黄瓜。';
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    request: async (_, options) => {
      prompts.push(JSON.parse(options.body).messages[0].content);
      return response(advice);
    },
  });
  for (const tag of ['constructor', '我的秘密店名', 'noodles:abc'])
    assert.equal(await fortune('noon-first', tag), undefined);
  assert.equal(await fortune('noon-first', 'beefnoodles'), advice);
  time += 3000;
  await fortune('noon-first', 'salad');
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /牛肉面/);
  assert.match(prompts[1], /轻食/);
});

test('同一情境的并发请求共享模型响应，失败后可重试', async () => {
  let calls = 0;
  let time = 0;
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    request: async () => {
      if (++calls === 1) throw new Error('timeout');
      return response(line);
    },
  });
  await assert.rejects(fortune('noon-first'), /timeout/);
  time += 3000;
  assert.deepEqual(await Promise.all([fortune('noon-first'), fortune('noon-first')]), [line, line]);
  assert.equal(calls, 2);
});

test('预生成按天气、时段和类别隔离，去重、轮换并共用进行中的请求', async () => {
  const alt = '先来口清汤，再尝一小口面吧！';
  let time = 0;
  let calls = 0;
  const metrics = [];
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    report: (e) => metrics.push(e),
    request: async (_, options) => {
      calls++;
      const body = JSON.parse(options.body);
      assert.equal(body.model, 'deepseek-flash');
      assert.match(body.messages[0].content, /有雨/);
      assert.match(body.messages[0].content, /牛肉面/);
      time += 400;
      return response(
        JSON.stringify({
          beefnoodles: [line, alt, line],
          salad: [line, line, '绝对安全！'],
          other: [line],
        }),
      );
    },
  });
  const a = fortune.prepare('noon-first:rain', ['beefnoodles', 'salad']);
  const b = fortune.prepare('noon-first:rain', ['salad']);
  const draw = fortune('noon-again:rain', 'beefnoodles');
  const [items, second, first] = await Promise.all([a, b, draw]);
  assert.equal(first, line);
  assert.deepEqual(items.beefnoodles.lines, [line, alt]);
  assert.deepEqual(second.salad.lines, [line]);
  assert.equal(items.other, undefined);
  assert.equal(await fortune('noon-first:rain', 'beefnoodles'), alt);
  assert.equal(await fortune('noon-again:rain', 'beefnoodles'), line);
  assert.deepEqual(await fortune.prepare('noon-again:clear', ['beefnoodles']), {});
  assert.deepEqual(await fortune.prepare('morning-first:rain', ['beefnoodles']), {});
  assert.deepEqual(metrics, [{ mode: 'batch', ms: 400, ok: true }]);
  assert.equal(calls, 1);
  time += 1800001;
  await fortune.prepare('noon-first:rain', ['beefnoodles']);
  assert.equal(calls, 2);
});

test('预生成只允许固定类别，拒绝异常输入，单条不合格不影响其他建议', async () => {
  let calls = 0;
  const fortune = createFortune({
    key: 'test',
    request: async () => {
      calls++;
      return response(
        JSON.stringify({ other: [null, '一定免费！', line], salad: ['雨天多吃菜！'] }),
      );
    },
  });
  for (const kinds of [[], ['__proto__'], ['餐厅名称'], ['other', 'salad', 'bowl', 'roast']]) {
    assert.equal(await fortune.prepare('night-first', kinds), undefined);
  }
  assert.equal(await fortune.prepare('night-first:unknown', ['salad']), undefined);
  assert.equal(calls, 0);
  const result = await fortune.prepare('night-first', ['other', 'salad']);
  assert.deepEqual(result.other.lines, [line]);
  assert.equal(result.salad, undefined);
});

test('预生成有独立上限，批次失败仍保留实时抽取预算', async () => {
  let time = 0,
    calls = 0;
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    request: async () => {
      calls++;
      return response(line);
    },
  });
  for (let i = 0; i < 15; i++) {
    time += 3000;
    await fortune.prepare('night-first', ['other']);
  }
  assert.equal(calls, 12);
  assert.equal(await fortune('night-first'), line);
  assert.equal(calls, 13);
});

test('预取期间抽到其他类别，实时请求等待剩余限流间隔并合并并发', async () => {
  let time = 0;
  const starts = [];
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    wait: async (ms) => {
      time += ms;
    },
    request: async () => {
      starts.push(time);
      time += 300;
      return response(starts.length === 1 ? JSON.stringify({ other: [line] }) : line);
    },
  });
  await fortune.prepare('night-first', ['other']);
  const draw = () => fortune('night-first', 'salad');
  assert.deepEqual(await Promise.all([draw(), draw()]), [line, line]);
  assert.deepEqual(starts, [0, 2000]);
});

test('同类预取耗尽手机等待时间后不再补发付费请求', async () => {
  let time = 0;
  let calls = 0;
  const fortune = createFortune({
    key: 'test',
    now: () => time,
    request: async () => {
      calls++;
      await Promise.resolve();
      time += 6000;
      return response('{}');
    },
  });
  const batch = fortune.prepare('night-first', ['other']);
  assert.equal(await fortune('night-first'), undefined);
  await batch;
  assert.equal(calls, 1);
});
