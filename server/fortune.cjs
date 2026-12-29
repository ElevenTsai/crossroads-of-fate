const { labels } = require('./weather.cjs');
const { readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');

function readKey() {
  if (process.env.DEEPSEEK_API_KEY) return process.env.DEEPSEEK_API_KEY;
  const file = process.env.CROSSROADS_SECRET_FILE;
  if (file) return parseEnv(readFileSync(file, 'utf8')).DEEPSEEK_API_KEY;
}

const periods = {
  morning: '早上',
  noon: '中午',
  afternoon: '下午',
  evening: '晚上',
  night: '深夜',
};
function createFortune({ key, request = fetch, now = Date.now } = {}) {
  const cache = new Map();
  let day = '',
    count = 0,
    last = -Infinity;
  return async function fortune(context) {
    const [base, weather, ...extra] = typeof context === 'string' ? context.split(':') : [];
    if (extra.length || (weather !== undefined && !Object.hasOwn(labels, weather))) return;
    if (
      !key ||
      typeof context !== 'string' ||
      !/^(morning|noon|afternoon|evening|night)-(first|again)$/.test(base)
    )
      return;
    const time = now();
    const today = new Date(time).toISOString().slice(0, 10);
    if (day !== today) {
      day = today;
      count = 0;
      cache.clear();
    }
    const saved = cache.get(context);
    if (saved && time - saved.time < 30000) return saved.line;
    if (count >= 50 || time - last < 2000) return;
    count++;
    last = time;
    const [period, kind] = base.split('-');
    const response = await request('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      signal: AbortSignal.timeout(4000),
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-flash',
        thinking: { type: 'disabled' },
        max_tokens: 64,
        messages: [
          {
            role: 'user',
            content:
              '你是爱吃饭的小猫小岔。现在是' +
              periods[period] +
              (kind === 'again' ? '，主人换了一家店' : '，刚抽好了吃饭的去处') +
              (weather
                ? '，当前天气为' + labels[weather] + '，自然地结合这一条天气信息，不预测之后的天气'
                : '，不要提及天气') +
              '。用猫咪的口吻俏皮地招呼主人出发，结合当前情境。只输出一句十二到十八个汉字，结尾带感叹号。不提具体店名、菜品、路况、价格、营业或健康。',
          },
        ],
      }),
    });
    if (!response.ok) return;
    const line = (await response.json()).choices?.[0]?.message?.content?.trim();
    if (
      typeof line !== 'string' ||
      !/^[\u4e00-\u9fff，、～]{5,24}[！。~～]$/.test(line) ||
      /安全|过敏|营业|保证|打折|免费|价格|元钱/.test(line) ||
      (!weather && /雨|晴|雪|雾|阴天|多云/.test(line))
    )
      return;
    cache.set(context, { line, time });
    return line;
  };
}
function handler() {
  const key = readKey();
  const fortune = createFortune({ key });
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'HEAD') return res.writeHead(key ? 204 : 503).end();
    if (req.method !== 'POST') {
      res.writeHead(405).end();
      return;
    }
    const line = await fortune(req.headers['x-crossroads-context']).catch(() => undefined);
    if (!line) {
      res.writeHead(204).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ line }));
  };
}
module.exports = { handler, createFortune };
