<p align="center"><img src="./doc/images/icon.png" width="104" alt="落音图标"></p>
<h1 align="center">落音 Android</h1>
<p align="center">在手机、平板和车机上，继续听自己喜欢的音乐。</p>
<p align="center">
  <a href="https://pan.quark.cn/s/cc60bee39479"><strong>下载 APK（夸克网盘）</strong></a> ·
  <a href="https://github.com/juanxinn/LuoYin-music">项目主页</a> ·
  <a href="./doc/development.md">开发与构建</a> ·
  <a href="https://github.com/juanxinn/LuoYin-music/issues">问题反馈</a>
</p>

落音是基于 [Q-music](https://github.com/Nshpiter/Q-music) 与 [LX Music Mobile](https://github.com/lyswhut/lx-music-mobile) 二次开发的安卓客户端，支持 Android 7.0 及以上。可以搜索歌曲、管理本地音乐，也可以登录 QQ 音乐、网易云音乐或酷狗，听自己的收藏和每日推荐。

第一次使用请先导入自己的音源，或添加本地歌曲。平台登录用于歌单、推荐和收藏，播放与下载仍需要可用音源。

## 下载与安装

1. 打开[夸克网盘分享页](https://pan.quark.cn/s/cc60bee39479)，先转存再下载 `Luoyin-v0.1.4-arm64.apk`。
2. 多数手机选择 arm64 包；安装失败时改用 universal 包。
3. 可以覆盖安装此前的落音预览版，本地数据和登录状态保留。

## 与上游的差异

- 品牌与图标改为落音，默认主题为茶青。
- 欢迎页增加雷达推荐、推荐新歌与热门歌手（QQ 音乐歌手榜）。
- 保留每日推荐、发现歌单与 WebDAV 备份恢复。
- 更新入口统一为夸克网盘，不再从上游 GitHub Releases 下载。

## 功能

- **搜索与发现**：聚合 / 单平台搜索、综合 / 音质排序、搜索历史与热搜、每日推荐、分类歌单、热门歌手、雷达推荐和推荐新歌。
- **平台账号**：登录 QQ 音乐、网易云或酷狗，查看推荐和歌单，也能收藏到有编辑权限的歌单。
- **B 站音频**：搜索公开视频、BV 号、多 P、合集 / 系列与公开收藏夹导入及更新。
- **播放**：经典与沉浸两套界面、逐字歌词、封面取色、播放队列、智能换源与音质切换。
- **本地与备份**：本地音乐导入、下载管理、WebDAV 曲库与配置备份恢复。
- **多端适配**：手机底部导航，平板与车机可选侧栏或悬浮导航；支持主题、字号和导航位置调整。

## 文档与开发

- [Android 开发、签名与打包](./doc/development.md)
- [后台播放与权限说明](./doc/android-background-playback.md)
- [B 站接口与内容范围](./doc/bilibili.md)
- [酷狗封面与安全验证](./doc/kugou-artwork-verification.md)
- [iOS 适配状态](./doc/ios-support.md)：目前没有可用的 iOS 安装包

应用 ID 为 `io.github.nshpiter.qmusic.mobile`，可与上游 LX Music Mobile 共存。项目使用 React Native，桌面端在独立的 `win` 分支维护，两端通过兼容的数据格式协作。

## 反馈与许可

请到 [Issues](https://github.com/juanxinn/LuoYin-music/issues) 提供系统 / 软件版本、复现步骤和错误提示；不要公开 Cookie、Token、音源密钥或私有配置。

本项目基于 Apache License 2.0 发行，保留 Q-music（Nshpiter）与 LX Music Mobile（lyswhut）的原始署名；也参考了 [WalnutBai/lx-lxwalnut-music-mobile](https://github.com/WalnutBai/lx-lxwalnut-music-mobile) 等开源项目。上游归属及修改说明见 [NOTICE](./NOTICE) 与 [MODIFICATIONS.md](./MODIFICATIONS.md)。仅用于技术学习与研究，请支持正版音乐。
