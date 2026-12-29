// Only the category key leaves the device. Never include a free-form shop name.
const kinds = [
  ['beefnoodles', /牛肉面|兰州拉面/, '来碗牛肉面，加份青菜和蛋。辣油单放，自己调到刚好。'],
  [
    'noodles',
    /面馆|面条|小面|拉面|拌面|米粉|米线|汤面/,
    '点碗面或粉，配点青菜。想吃辣的话，先加一小勺。',
  ],
  ['hotpot', /麻辣烫|冒菜|火锅/, '先挑两样喜欢的蔬菜，再拿豆腐和肉片，最后给主食留点位置。'],
  ['salad', /轻食|沙拉|green /i, '想吃得清爽又顶饱，可以搭配鸡肉和玉米，酱汁分开放。'],
  ['roast', /烧腊|叉烧|烧鹅/, '试试双拼饭，配一份青菜，酱汁另放。'],
  [
    'bowl',
    /牛丼|咖喱|盖饭|黄焖鸡|便当/,
    '选一份喜欢的盖饭，配个小菜。酱汁先拌一半，留一半慢慢吃。',
  ],
  [
    'fastfood',
    /汉堡|炸鸡|麦当劳|肯德基|KFC/i,
    '想吃汉堡就点个喜欢的口味，和同事分一份薯条，刚好尝个鲜。',
  ],
  ['buffet', /食堂|自选|自助/, '先绕一圈看看今天有什么，再挑一荤两素，给最喜欢的菜留点位置。'],
  ['dumpling', /馄饨|云吞|水饺|饺子/, '试试汤里加点紫菜和葱花，旁边放碟醋，蘸着吃也香。'],
  ['sushi', /寿司/, '先挑两种喜欢的寿司，再看看有没有热汤可以搭配。'],
  ['stirfry', /小炒|大厨|家常菜/, '和同事各挑一道喜欢的菜，再合点一份时蔬，一桌能尝好几样。'],
] as const;

export function meal(name: string) {
  const match = kinds.find(([, pattern]) => pattern.test(name));
  return {
    kind: match?.[0] ?? 'other',
    tip: match?.[2] ?? '问问今天的拿手菜，和同事各点一份不一样的，交换尝尝。',
  };
}

export function nextMeal(name: string, last?: string) {
  const { kind } = meal(name);
  if (kind === 'noodles' || kind === 'beefnoodles') {
    if (last && ['noodles', 'beefnoodles'].includes(meal(last).kind))
      return '上次也选了面食，下顿换个小炒配米饭吧。';
    return '下顿换换口味，来份时蔬小炒配米饭吧。';
  }
  if (last === name) return '上次也选了这家，今天试试没点过的口味？';
  if (kind === 'fastfood' || kind === 'roast') return '下顿可以换成番茄豆腐汤，配一盘青菜。';
  return '';
}
