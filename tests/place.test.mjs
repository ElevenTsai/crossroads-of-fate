import test from 'node:test';
import assert from 'node:assert/strict';
import { placeName } from '../src/place.ts';

test('城市和区县按地名显示，不展示门牌或重复城市', () => {
  assert.equal(placeName({ city: '杭州市', district: '西湖区' }), '杭州 / 西湖区');
  assert.equal(placeName({ city: '浦东新区', region: '上海市' }), '上海 / 浦东新区');
  assert.equal(
    placeName({ city: '深圳市', district: '科技园街道', subregion: '南山区' }),
    '深圳 / 南山区',
  );
  assert.equal(placeName({ city: '北京市', district: '北京' }), '北京');
  assert.equal(placeName({ city: '杭州市', district: '某街道' }), '杭州');
  assert.equal(placeName({ city: '成都市' }), '成都');
  assert.equal(placeName({ district: '朝阳区' }), '朝阳区');
  assert.equal(placeName({ name: '某小区', street: '某路', region: '浙江省' }), '');
  assert.equal(placeName(), '');
});
