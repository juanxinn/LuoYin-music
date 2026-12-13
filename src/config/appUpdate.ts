import updateConfig from '../../publish/luoyin-update.json'
import { openUrl, toast } from '@/utils/tools'

/**
 * 落音更新配置（无需后端）。
 * 二改版不在 GitHub Releases 分发安装包，更新入口统一走夸克网盘；
 * 发新版本时修改 publish/luoyin-update.json 并重新打包。
 */
export const APP_UPDATE = {
  name: '落音',
  version: updateConfig.version,
  minVersion: updateConfig.minVersion ?? updateConfig.version,
  downloadUrl: updateConfig.downloadUrl,
  notes: updateConfig.notes,
  history: updateConfig.history,
}

/** 由系统浏览器/夸克 App 打开分享页；失败时给出提示，不抛出未处理异常。 */
export const openUpdateDownload = async(url = APP_UPDATE.downloadUrl) => {
  try {
    await openUrl(url)
  } catch {
    toast(global.i18n.t('version_link_open_failed'))
  }
}
