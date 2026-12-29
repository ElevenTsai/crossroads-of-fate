# Android APK

使用 `apk` 配置生成可直接安装的 Release APK。应用安装后可以离线打开，无需 Expo Go 或开发服务器。该配置用于内部分发，不会提交到 Google Play。

## 构建

在项目根目录运行以下命令。云端构建会使用 Expo 账户的构建额度，本机无需安装 Android SDK。

```sh
npm ci
npx --yes eas-cli@latest whoami
npx --yes eas-cli@latest init
npx --yes eas-cli@latest project:info
npx --yes eas-cli@latest build --platform android --profile apk
```

使用自己的副本时，请先设置独立的 Android 包名并关联自己的 EAS 项目。首次构建时，核对账户和项目归属，再按提示选择或生成 Android 签名密钥。升级安装需要保持包名与签名密钥一致。配置使用 EAS 远程版本管理，自动递增 `versionCode`。

## 安装与验收

用 Android 手机打开 EAS 构建完成页，下载 APK，按系统提示授予安装来源权限。也可以在已连接并授权 USB 调试的电脑上执行 `adb install -r app.apk`，将文件名替换为实际下载路径。

安装后开启飞行模式，检查冷启动、选餐、音量开关和清单持久化。更新已有安装时，确认旧清单和足迹仍在。
