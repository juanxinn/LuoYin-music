import { compareVer } from '@/utils'
import versionActions from '@/store/version/action'
import versionState, { type InitState } from '@/store/version/state'
import { APP_UPDATE, openUpdateDownload } from '@/config/appUpdate'
import { showVersionModal } from '@/navigation'
import { Navigation } from 'react-native-navigation'
import { getIgnoreVersion, getIgnoreVersionTime, saveIgnoreVersion } from '@/utils/data'
import { fetchRemoteUpdate, localUpdate, type RemoteUpdate } from '@/core/updateFeed'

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
 * 远程版本清单是唯一更新依据；请求失败时回退到打包时的本地配置。
 * 同一版本点“稍后”后 24 小时内不再自动弹窗，低于 minVersion 时不受忽略影响。
 */
const doCheckUpdate = async(silent = false, manual = false) => {
  versionActions.setVersionInfo({ status: 'checking', isLatest: false, isUnknown: false, downloadMessage: '' })
  let remote: RemoteUpdate | null = null
  try {
    remote = await fetchRemoteUpdate()
  } catch {}
  const latest = remote ?? localUpdate()
  const current = process.versions.app
  const isLatest = compareVer(current, latest.version) != -1
  const belowMin = compareVer(current, latest.minVersion) < 0
  const versionInfo: InitState['versionInfo'] = {
    ...versionState.versionInfo,
    newVersion: {
      version: latest.version,
      desc: latest.notes,
      history: APP_UPDATE.history,
      minVersion: latest.minVersion,
      downloadUrl: latest.downloadUrl,
      versionCode: latest.versionCode,
    },
    status: 'idle',
    isUnknown: false,
    isLatest,
  }
  versionActions.setVersionInfo(versionInfo)

  if (isLatest || silent) return
  const [ignoredVersion, ignoredAt] = await Promise.all([getIgnoreVersion(), getIgnoreVersionTime()])
  if (!manual && !belowMin && ignoredVersion == latest.version && Date.now() - ignoredAt < 24 * 86400000) return
  showModal()
}

let checkPromise: Promise<void> | null = null
export const checkUpdate = async(silent = false, manual = false) => {
  if (!checkPromise) checkPromise = doCheckUpdate(silent, manual).finally(() => { checkPromise = null })
  return checkPromise
}

/** 打开版本清单里的网盘地址；用户转存后下载安装。 */
export const downloadUpdate = async() => {
  const url = versionState.versionInfo.newVersion?.downloadUrl ?? APP_UPDATE.downloadUrl
  await openUpdateDownload(url)
}

/** 兼容旧调用：更新方式已改为网盘手动下载。 */
export const installUpdate = downloadUpdate

export const setIgnoreVersion = (version: InitState['ignoreVersion']) => {
  versionActions.setIgnoreVersion(version)
  saveIgnoreVersion(version)
}
