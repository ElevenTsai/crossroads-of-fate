import assert from 'node:assert/strict';
import test from 'node:test';
import { createFortune } from '../server/fortune.cjs';

const line = '喵，跟上我的小爪子去吃饭吧！';
const response = (content) => Response.json({ choices: [{ message: { content } }] });

test('只接受时段和重抽标记，复用短期响应并限制调用次数', async () => {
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
    response('长'.repeat(50) + '！'),
  ]) {
    assert.equal(
      await createFortune({ key: 'test', request: async () => result })('noon-first'),
      undefined,
    );
  }
});
