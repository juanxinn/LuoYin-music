<template lang="pug">
dt#about {{ $t('setting__about') }}
dd
  .p.small
    | 当前版本：v{{ appVersion }}
  .p.small
    |落音是免费的桌面音乐播放器，基于 LX Music Desktop 二次开发的独立版本。
  .p.small
    | 开源地址：
    span.hover.underline(:aria-label="$t('setting__click_open')" @click="openUrl('https://github.com/juanxinn/LuoYin-music')") https://github.com/juanxinn/LuoYin-music
  .p.small
    | 最新版下载（夸克网盘）：
    span.hover.underline(:aria-label="$t('setting__click_open')" @click="openUrl('https://pan.quark.cn/s/cc60bee39479')") 夸克网盘
  .p.small
    | 上游项目：
    span.hover.underline(:aria-label="$t('setting__click_open')" @click="openUrl('https://github.com/lyswhut/lx-music-desktop#readme')") LX Music Desktop
  .p.small
    strong 发布渠道只有夸克网盘和 GitHub 仓库
    | ，没有应用商店、公众号、群聊等所谓「官方账号」，谨防被骗。
  .p.small
    | 遇到问题请到&nbsp;
    span.hover.underline(:aria-label="$t('setting__click_open')" @click="openUrl('https://github.com/juanxinn/LuoYin-music/issues')") GitHub Issues
    | &nbsp;反馈，并附上系统版本、软件版本和复现步骤。本软件没有客服。
  .p.small
    | 开发初衷仅是为了对新技术的学习与研究，请支持正版音乐。
  .p.small
    | 你已签署本软件的
    base-btn(min @click="handleShowPact") 许可协议
    | 。上游项目协议可在
    strong.hover.underline(:aria-label="$t('setting__click_open')" @click="openUrl('https://github.com/lyswhut/lx-music-desktop#%E9%A1%B9%E7%9B%AE%E5%8D%8F%E8%AE%AE')") LX Music README
    | 查看。
  br
  .p.small
    |落音基于 Q-music（Nshpiter）与 LX Music Desktop（lyswhut）二次开发，遵循 Apache License 2.0，保留原始署名与修改说明。
</template>

<script>
import { isShowPact } from '@renderer/store'
import { openUrl, clipboardWriteText } from '@common/utils/electron'

export default {
  name: 'SettingAbout',
  setup() {
    const handleShowPact = () => {
      isShowPact.value = true
    }
    return {
      openUrl,
      clipboardWriteText,
      handleShowPact,
      appVersion: process.versions.app,
    }
  },
}
</script>
