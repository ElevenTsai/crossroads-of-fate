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
