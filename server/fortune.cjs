const { labels } = require('./weather.cjs');
const { readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');

function readKey() {
  if (process.env.DEEPSEEK_API_KEY) return process.env.DEEPSEEK_API_KEY;
  const file = process.env.CROSSROADS_SECRET_FILE;
  if (file) return parseEnv(readFileSync(file, 'utf8')).DEEPSEEK_API_KEY;
}

const dishes = {
  beefnoodles: '牛肉面',
  noodles: '面或粉',
  hotpot: '烫煮类',
  salad: '轻食',
  roast: '烧腊',
  bowl: '盖饭',
  fastfood: '西式快餐',
  buffet: '自选菜',
  dumpling: '饺子或馄饨',
  sushi: '寿司',
  stirfry: '家常小炒',
  other: '未知',
};
const periods = {
  morning: '早上',
  noon: '中午',
  afternoon: '下午',
  evening: '晚上',
  night: '深夜',
};
function createFortune({ key, request = fetch, now = Date.now } = {}) {
  const cache = new Map();
  const pending = new Map();
  let day = '',
    count = 0,
    last = -Infinity;
  return async function fortune(context, dish = 'other') {
    if (typeof dish !== 'string' || !Object.hasOwn(dishes, dish)) return;
    const [base, weather, ...extra] = typeof context === 'string' ? context.split(':') : [];
    if (extra.length || (weather !== undefined && !Object.hasOwn(labels, weather))) return;
    if (
      !key ||
      typeof context !== 'string' ||
      !/^(morning|noon|afternoon|evening|night)-(first|again)$/.test(base)
    )
      return;
    const cacheKey = context + '|' + dish;
    if (pending.has(cacheKey)) return pending.get(cacheKey);
    const task = generate(cacheKey, base, weather, dish).finally(() => pending.delete(cacheKey));
    pending.set(cacheKey, task);
    return task;
  };
  async function generate(cacheKey, base, weather, dish) {
    const time = now();
    const today = new Date(time).toISOString().slice(0, 10);
    if (day !== today) {
      day = today;
      count = 0;
      cache.clear();
    }
    const saved = cache.get(cacheKey);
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
        max_tokens: 140,
        messages: [
          {
            role: 'user',
            content:
              '你是陪同事吃饭的小猫小岔，像熟悉的饭搭子一样说话。现在是' +
              periods[period] +
              (kind === 'again' ? '，刚换了家店' : '') +
              (weather ? '，当前天气为' + labels[weather] + '，自然地呼应天气' : '，不要提天气') +
              (dish === 'other'
                ? '。不知道餐厅类型，给一个和同事一起点菜的小窍门，不猜菜系'
                : '。抽到的餐饮类型是' +
                  dishes[dish] +
                  '，请给一个贴合这种食物的点餐搭配，提到具体的配菜或口味') +
              '。用建议语气，不假装知道菜单。只输出一到两句自然中文，共三十到五十字。不要标题、表情、数字、店名、报价、健康建议、套话或自我介绍。',
          },
        ],
      }),
    });
    if (!response.ok) return;
    const line = (await response.json()).choices?.[0]?.message?.content?.trim();
    if (
      typeof line !== 'string' ||
      !/^[\u4e00-\u9fff，、～。！：；“”「」？~]{5,78}[！。？~～]$/.test(line) ||
      /安全|过敏|营业|保证|打折|免费|价格|元钱|块钱|预算|优惠|本店|必有|减脂|降糖/.test(line) ||
      (!weather && /雨|晴|雪|雾|阴天|多云/.test(line))
    )
      return;
    cache.set(cacheKey, { line, time });
    return line;
  }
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
    const line = await fortune(
      req.headers['x-crossroads-context'],
      req.headers['x-meal-kind'],
    ).catch(() => undefined);
    if (!line) {
      res.writeHead(204).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ line }));
  };
}
module.exports = { handler, createFortune };
