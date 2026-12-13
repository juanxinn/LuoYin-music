import { compareVer } from '@/utils'
import versionActions from '@/store/version/action'
import versionState, { type InitState } from '@/store/version/state'
import { APP_UPDATE, openUpdateDownload } from '@/config/appUpdate'
import { showVersionModal } from '@/navigation'
import { Navigation } from 'react-native-navigation'
import { saveIgnoreVersion } from '@/utils/data'

export const showModal = () => {
  if (versionState.showModal) return
  versionActions.setVisibleModal(true)
  showVersionModal()
}

export const hideModal = (componentId: string) => {
  if (!versionState.showModal) return
  versionActions.setVisibleModal(false)
  void Navigation.dismissOverlay(componentId)
}

/**
 * 落音没有独立的更新后台：版本信息来自本地配置，安装包统一放在夸克网盘。
 * 检查只刷新「最新版本/更新说明」，不会联网请求上游项目的发布信息。
 */
const doCheckUpdate = async() => {
  versionActions.setVersionInfo({ status: 'checking', isLatest: false, isUnknown: false, downloadMessage: '' })
  const versionInfo: InitState['versionInfo'] = {
    ...versionState.versionInfo,
    newVersion: {
      version: APP_UPDATE.version,
      desc: APP_UPDATE.notes,
      history: APP_UPDATE.history,
    },
    status: 'idle',
    isUnknown: false,
    isLatest: compareVer(process.versions.app, APP_UPDATE.version) != -1,
  }
  versionActions.setVersionInfo(versionInfo)
}

let checkPromise: Promise<void> | null = null
export const checkUpdate = async(_silent = false) => {
  if (!checkPromise) checkPromise = doCheckUpdate().finally(() => { checkPromise = null })
  return checkPromise
}

/** 打开系统浏览器/夸克 App 的分享页，由用户转存后下载安装。 */
export const downloadUpdate = async() => {
  await openUpdateDownload()
}

/** 兼容旧调用：更新方式已改为夸克网盘手动下载。 */
export const installUpdate = downloadUpdate

export const setIgnoreVersion = (version: InitState['ignoreVersion']) => {
  versionActions.setIgnoreVersion(version)
  saveIgnoreVersion(version)
}
