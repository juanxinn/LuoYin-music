<p align="center">
  <img src="./doc/images/icon.png" width="104" alt="落音图标">
</p>

<h1 align="center">落音 桌面版</h1>

<p align="center">在电脑上，继续听自己喜欢的音乐。</p>

<p align="center">
  <a href="https://pan.quark.cn/s/cc60bee39479"><strong>下载（夸克网盘）</strong></a> ·
  <a href="https://github.com/juanxinn/LuoYin-music">项目主页</a> ·
  <a href="./doc/development.md">开发与构建</a> ·
  <a href="https://github.com/juanxinn/LuoYin-music/issues">问题反馈</a>
</p>

落音是一款免费、开源的桌面音乐播放器，基于 [Q-music](https://github.com/Nshpiter/Q-music) 与 [LX Music Desktop](https://github.com/lyswhut/lx-music-desktop) 二次开发。支持 Windows、macOS 与 Linux，在线听歌需要先导入可用音源。

## 分支说明

| 分支 | 内容 |
| --- | --- |
| `main` | 安卓客户端 |
| `win` | 桌面客户端（当前分支） |

桌面端安装包统一放在[夸克网盘](https://pan.quark.cn/s/cc60bee39479)。Windows 安装包尚未单独上传，发布前请以仓库说明和网盘文件为准。

## 功能

- **搜索与平台**：聚合 / 单平台搜索，支持 QQ 音乐、网易云音乐、酷狗和 B 站公开音频。
- **账号与歌单**：登录平台账号，读取推荐、歌单和收藏；支持平台收藏与本地歌单管理。
- **播放**：经典 / 沉浸两种播放页、逐字歌词、封面取色、播放队列、智能换源。
- **桌面体验**：迷你播放器、桌面歌词、全局快捷键、托盘控制。
- **数据与备份**：本地音乐导入、下载管理、WebDAV / S3 曲库与配置加密备份。
- **外观**：明暗模式、自定义主题、玻璃效果和性能模式。

在线内容依赖音源和平台接口，平台风控或音源失效时可能无法播放；软件不内置版权内容，请支持正版音乐。

## 开发与构建

- [桌面端开发、构建与数据目录](./doc/development.md)
- [macOS 安装与双架构构建](./doc/macos-build.md)
- [完整更新日志](./publish/changeLog.md)

```bash
npm ci
npm run dev
npm run build
```

发布前请同步 `publish/win-version.json` 的 `version`、`downloadUrl` 和更新说明，并上传到：
`https://luoyin.xxxsc.com/win/version.json`

## 反馈与许可

问题请提交到 [Issues](https://github.com/juanxinn/LuoYin-music/issues)，附上系统与软件版本、复现步骤和错误提示。请勿公开账号 Cookie、Token、音源密钥或私有配置。

落音基于 Q-music（Nshpiter）与 LX Music Desktop（lyswhut）二次开发，遵循 [Apache License 2.0](./LICENSE)，保留上游归属与修改说明；详见 [NOTICE](./NOTICE) 与 [MODIFICATIONS.md](./MODIFICATIONS.md)。音乐、歌词、封面及平台商标归各自权利人所有。
