# 命运的十字路口 · Crossroads of Fate

每天中午走到路口，大家都说“随便”，却谁也没迈出第一步。把常去的店按路牌分类，下雨就点「过天桥」选「本轮都不去」，剩下的交给小岔。
清单支持自定义路牌。1～7 个分类各有专属街景，8 个及以上分类自动切换成可滚动的双列列表。点击路牌可以连续跳过几家店、暂停整个方向，或点「今天就去这边」在这个方向内抽取。点主按钮上方的状态条查看本轮详情，逐家恢复、清空心愿或重新开始。删除路牌后，原来的店铺会转入挎包。

街景里的房屋和路牌随距离变小。暂停某个方向后，木牌上的数字会换成蓝灰色「休」章。轻点小岔，按「想一想 → 挥挥爪 → 舔舔爪 → 抱饭团」的顺序轮换动作，每个动作有自己的喵叫。打开系统的「减少动态效果」后，小岔会静静等你点它。

晴天、多云、阴天、雾天、雨天、雷雨和雪天各有白天与夜晚的整幅天空。可在设置里预览，关闭天气时也保留昼夜变化。

<p align="center">
  <img src="docs/home.png" width="31%" alt="午饭路口，四块路牌共 14 家店">
  <img src="docs/wish.png" width="31%" alt="今天的心愿，选择偏好和严格条件">
  <img src="docs/result.png" width="31%" alt="小岔带路，选择出发或换一家">
</p>

## 一部手机就能用

- **许个心愿**　点左下角的星星，选择偏好或输入一句话。每家店起始一张签，每符合一个偏好多一张。「不吃面」「只在园区」直接筛选。店铺按名称、路牌和手动标签识别，支持在清单里补充标签。确认选择、重开或跨日后清空本轮心愿。
- **标注店铺**　在「清单 → 心愿标签」里批量调整，也可以编辑单家店铺。点「AI 生成标签」会把这一页的店名发给 DeepSeek。检查建议后保存，手动取消的标签不会被重新加回。
- **自己决定是否联网**　快捷标签、本机识别和抽取均可离线使用。开启 AI 后，只有点「AI 解读」才会发送输入的心愿，核对标签并点「许愿完成」后生效。
- **把街区换成自己的**　在「清单」里增删路牌分类，批量粘贴店名，每行一家。没选方向的店先放进挎包，照常参与抽取。
- **只跳过这一轮**　点路牌选择要跳过的店，挎包里的店可在本轮详情中调整。确认、重开一轮或跨日后，临时排除自动清空。
- **决定去哪里**　「换换口味」默认避开上次确认的店。「换一家」排除刚拒绝的店。「听天由命」允许连续抽中同一家。
- **留下足迹**　只记录确认的选择。看到结果就锁屏也没关系，下次可以继续或补记。各清单独立保存，卸载或清除站点数据会丢失本地记录。
- **调节声音**　设置里可以分别控制背景音乐和交互音效。默认音乐关闭、音效开启，离开前台后静音。

<p align="center">
  <img src="docs/block.png" width="24%" alt="本轮跳过过天桥的 3 家店">
  <img src="docs/choices.png" width="24%" alt="本轮详情与单店跳过">
  <img src="docs/lists.png" width="24%" alt="清单与店铺开关">
  <img src="docs/sound.png" width="24%" alt="听天由命和换换口味两种抽取模式">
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

[选店引擎](src/engine.ts)先过滤停用和本轮排除项，「换换口味」会避开上次确认的店，只剩上次那家时会先征求同意。没有偏好加签时，通过系统随机源和拒绝采样，在剩余店铺间等概率抽取，再显示对应路牌。若一条路有 3 家、另一条路有 1 家，每家概率均为 25%。

```sh
npm test
npm run typecheck
npm run lint
npx expo export -p web -p ios -p android
```

最后一条命令生成三端资源。生成可安装包请先替换示例包名，使用自己的 EAS 项目和签名材料。参见 [Android APK 构建指南](docs/android.md)。

## 发版策略

日常更新默认只递增构建号。修复问题、优化插画和音效、改进性能或小幅调整功能时，保持 [app.json](app.json) 中的 `expo.version` 不变。只有重要功能更新或阶段性发布才提升版本号。

例如，iOS 从 `1.2 (7)` 修复问题后发 `1.2 (8)`，下一次重要功能更新再发 `1.3 (9)`。括号内是构建号，升级版本时也不重置。

- 构建前核对 [eas.json](eas.json)。EAS 远程管理构建号，iOS 的 `production` 自动递增 `buildNumber`，Android 的 `apk` 自动递增 `versionCode`。两端独立计数，允许跳号，以构建结果为准。
- 发布时分别记录两端的版本号和构建号。TestFlight 内测可用后，仍需核对外测组的分发状态。[Apple 的外测规则](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)允许同一版本的后续构建免去完整审核，具体由 Apple 决定。

## 隐私与计划

仓库只含示例清单。抽取在本机完成。[出门天气与小岔 AI 点餐建议](docs/ai.md)默认关闭。自动定位需前台授权，手动选城市无需定位。离线模式暂停这两项联网功能。

## 许可

[MIT](LICENSE)。街区与角色插画使用 OpenAI 图像生成工具制作，背景音乐与提示音使用 Sound 生成。全局字体 ZCOOL KuaiLe 通过 Expo Google Fonts 引入，遵循其 [SIL Open Font License](https://github.com/google/fonts/blob/main/ofl/zcoolkuaile/OFL.txt)。第三方依赖遵循各自的许可。
