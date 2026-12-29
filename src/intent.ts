import type { Wish } from './engine';

const clues: [Wish, RegExp][] = [
  ['light', /清淡|清爽|少油|不想.*油|不油|不辣/],
  ['warm', /热乎|热汤|暖和|热的|热腾/],
  ['spicy', /重口|麻辣|吃辣|辣的/],
  ['full', /饱|很饿|好饿/],
  ['meat', /来点肉|吃肉|想.*肉/],
  ['cheap', /便宜|省钱|省点钱|实惠|预算|不.{0,3}贵/],
  ['near', /近一?点|就近|少走|不.{0,4}走.{0,2}远|别太远|附近/],
  ['fast', /快一?点|赶时间|开会|有会|快餐/],
  ['noNoodles', /(不|别|避开|不要|除去).{0,5}面(?!包)/],
  ['inside', /不.{0,3}出园区|园区内|园区里|只在园区/],
  ['yesterday', /避开昨天|昨天.*(不|别|跳过)|不.*昨天/],
];
export function interpret(text: string) {
  const clauses = text.split(/[，、。！,；\s]+|也|但/);
  return clues
    .filter(([wish, re]) =>
      clauses.some((part) => {
        if (wish === 'spicy' && /不.*(辣|重口)|别.*(辣|重口)|少辣/.test(part)) return false;
        if (wish === 'inside' && /(不|别).*在园区/.test(part)) return false;
        if (wish === 'light' && /(不|别).*清淡/.test(part)) return false;
        if (wish === 'warm' && /(不|别).*热/.test(part)) return false;
        if (wish === 'meat' && /不.*肉|别.*肉|不.*面/.test(part)) return false;
        return re.test(part);
      }),
    )
    .map(([wish]) => wish);
}
