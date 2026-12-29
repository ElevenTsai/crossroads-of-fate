# 命运的十字路口 · Crossroads of Fate

每天中午走到路口，大家都说“随便”，却谁也没迈出第一步。把常去的店按路牌分类，下雨就点一下「过天桥」，小岔搬来路障，剩下的交给它。
清单支持自定义路牌。1～7 个分类各有专属街景，8 个及以上分类自动切换成可滚动的双列列表。在「编辑清单与路牌」中关掉开关并保存，或在首页点路牌，只跳过本轮，随时可以恢复。编辑清单并移除路牌后，原来的店铺会转入挎包。点击底部「路口」可逐家跳过或恢复。

<p align="center">
  <img src="docs/home.png" width="31%" alt="午饭路口，四块路牌共 14 家店">
  <img src="docs/block.png" width="31%" alt="小岔摆上路障，本轮跳过过天桥的 3 家店">
  <img src="docs/result.png" width="31%" alt="小岔带路，选择出发或换一家">
</p>

## 一部手机就能用

- **把街区换成自己的**　在「清单」里增删路牌分类，批量粘贴店名，每行一家。没选方向的店先放进挎包，照常参与抽取。
- **只跳过这一轮**　点路牌跳过一条路，再点恢复。也可以点「路口」单独跳过一家。确认、重开一轮或跨日后，临时排除自动清空。
- **决定去哪里**　「换换口味」默认避开上次确认的店，最多可避开最近三次。「换一家」排除刚拒绝的店。「听天由命」允许连续抽中同一家。
- **留下足迹**　只记录确认的选择。看到结果就锁屏也没关系，下次可以继续或补记。各清单独立保存，卸载或清除站点数据会丢失本地记录。
- **调节声音**　设置里可以分别控制背景音乐和交互音效。默认音乐关闭、音效开启，离开前台后静音。

<p align="center">
  <img src="docs/choices.png" width="32%" alt="本轮候选与单店跳过">
  <img src="docs/lists.png" width="32%" alt="清单与店铺开关">
  <img src="docs/sound.png" width="32%" alt="抽取设置与音量滑杆">
</p>

## 跑起来

使用 Node.js 22.23 或兼容版本和 npm。项目使用 Expo SDK 58、React Native、TypeScript 和 Expo Router。

```sh
git clone https://github.com/ElevenTsai/crossroads-of-fate.git
cd crossroads-of-fate
npm ci
npm run web
```

用手机预览时，在同一局域网运行 `npm start`，再用兼容的 Expo Go 扫码。iPhone 真机如提示登录，请在终端和手机使用相同的 Expo 账号。日常抽取不依赖业务服务器，开发预览需要连接 Metro。

## 随机规则

[选店引擎](src/engine.ts)先过滤停用和本轮排除项，再避开最近确认的结果。候选耗尽时仅按从早到晚的顺序放宽历史限制。只剩上次那家时会先征求同意。通过系统随机源和拒绝采样，在剩余店铺间等概率抽取，再显示对应路牌。若一条路有 3 家、另一条路有 1 家，每家概率均为 25%。

```sh
npm test
npm run typecheck
npm run lint
npx expo export -p web -p ios -p android
```

最后一条命令生成三端资源。生成可安装包请先替换示例包名，使用自己的 EAS 项目和签名材料。参见 [Android APK 构建指南](docs/android.md)。

## 隐私与计划

仓库只含示例清单。抽取在本机完成。[出门天气与小岔 AI 点餐建议](docs/ai.md)默认关闭。自动定位需前台授权，手动选城市无需定位。离线模式暂停这两项联网功能。

## 许可

[MIT](LICENSE)。街区与角色插画使用 OpenAI 图像生成工具制作，背景音乐与提示音使用 Sound 生成。标题字体 ZCOOL KuaiLe 通过 Expo Google Fonts 引入，遵循其 [SIL Open Font License](https://github.com/google/fonts/blob/main/ofl/zcoolkuaile/OFL.txt)。第三方依赖遵循各自的许可。
