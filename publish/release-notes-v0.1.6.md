# 落音 v0.1.6

## 下载

夸克网盘：https://pan.quark.cn/s/cc60bee39479

转存后下载 `Luoyin-v0.1.6-arm64.apk`。

## 变更

- 应用包名改为 `com.xxxsc.luoyin`，不再使用上游的 `io.github.nshpiter.qmusic.mobile`。
- 移除 standalone 的 `.preview` 后缀，安装后包名固定为 `com.xxxsc.luoyin`。
- 包名变更后属于全新应用，不能覆盖旧版安装，旧版数据不会自动迁移。

## 注意

旧版落音（`io.github.nshpiter.qmusic.mobile.preview`）仍会保留在手机上，可手动卸载。需要保留歌单或设置时，先在旧版导出配置/WebDAV 备份，再在新版恢复。

## 校验

`node scripts/release-luoyin.cjs --check`
