# 落音 v0.1.2

## 下载与安装

- 夸克网盘：https://pan.quark.cn/s/cc60bee39479
- 在浏览器打开分享页，先转存再下载 `Luoyin-v0.1.2-arm64.apk`；arm64 安装失败时改用 universal 包。
- 安装包沿用 `io.github.nshpiter.qmusic.mobile.preview` 调试签名，可直接覆盖此前的落音 / Q-music 预览版，数据保留。

## 本次变更

- 更新入口统一到夸克网盘：版本弹窗、设置 → 软件更新、关于页均打开系统浏览器，不再从上游 GitHub 下载。
- 新增本地更新配置 `publish/luoyin-update.json`，版本、更新说明与下载地址保持单一来源；提供 `scripts/release-luoyin.cjs` 同步版本号。
- 首次启动许可协议标题与版权说明改为「落音」，接受按钮等待从 20 秒缩短为 5 秒。
- 防骗提示改为落音 + 夸克发布渠道，清理更新流程中的旧名称。
- 同步上游 0.4.49：播放列表同步、搜索联想、音源记忆、悬浮播放器、播放速度面板等。

## 开发校验

- `npx tsc --noEmit`
- `npx eslint`（更新、协议、版本页相关文件）
- `node scripts/release-luoyin.cjs --check`
