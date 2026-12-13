import { toRaw } from '@common/utils/vueTools'
import { filterMusicList, fixNewMusicInfoQuality } from '@renderer/utils'
import { getListMusics, overwriteListFull } from '@renderer/store/list/action'
import { defaultList, loveList, userLists } from '@renderer/store/list/state'
import { appSetting, updateSetting } from '@renderer/store/setting'

/**
 * WebDAV 备份的数据流转：
 * 渲染进程负责组装/还原数据（可访问歌单与设置），主进程只负责加密存取配置和上传下载。
 * 备份文件格式与本地「所有数据」导出保持一致的思路：设置 + 全部歌单。
 */
export const WEBDAV_BACKUP_FORMAT = 'qmusic-webdav-backup'

interface WebdavBackupList {
  id: string
  name: string
  list: LX.Music.MusicInfo[]
  [key: string]: unknown
}

const getAllLists = async(): Promise<WebdavBackupList[]> => {
  const lists: WebdavBackupList[] = []
  lists.push(await getListMusics(defaultList.id).then((musics: LX.Music.MusicInfo[]) => ({ ...toRaw(defaultList), list: toRaw(musics) }) as unknown as WebdavBackupList))
  lists.push(await getListMusics(loveList.id).then((musics: LX.Music.MusicInfo[]) => ({ ...toRaw(loveList), list: toRaw(musics) }) as unknown as WebdavBackupList))
  for await (const list of userLists) {
    lists.push(await getListMusics(list.id).then((musics: LX.Music.MusicInfo[]) => ({ ...toRaw(list), list: toRaw(musics) }) as unknown as WebdavBackupList))
  }
  return lists
}

// 账号、密钥类设置不写入备份文件，避免明文上传到第三方存储
const sensitiveSettingExp = /cookie|token|password|secret|apikey|api_key|privatekey/i
const pickPortableSetting = () => Object.fromEntries(
  Object.entries(appSetting).filter(([key]) => !key.startsWith('sync.') && !sensitiveSettingExp.test(key)),
)

export const buildWebdavBackupPayload = async() => {
  const payload = {
    format: WEBDAV_BACKUP_FORMAT,
    version: 1,
    createdAt: Date.now(),
    data: {
      setting: pickPortableSetting(),
      playList: await getAllLists(),
    },
  }
  return JSON.stringify(payload)
}

export const readWebdavBackupSummary = (payload: unknown) => {
  const data = (payload as { data?: { setting?: Record<string, unknown>, playList?: unknown[] } })?.data
  return {
    settingCount: data?.setting ? Object.keys(data.setting).length : 0,
    listCount: Array.isArray(data?.playList) ? data.playList.length : 0,
    songCount: Array.isArray(data?.playList)
      ? data.playList.reduce((total: number, list: any) => total + (Array.isArray(list?.list) ? list.list.length : 0), 0)
      : 0,
  }
}

/**
 * 使用云端备份覆盖本地歌单与设置。
 * - 恢复前保留本地快照，任一步失败就回滚，避免「歌单已换、设置没换」的半恢复状态。
 * - 协议同意标记沿用当前值：备份里没有或用户没主动改过时，不因恢复而重新弹协议。
 * - allowRollback=false 仅用于回滚本身，防止互相递归。
 */
export const applyWebdavBackup = async(payload: unknown, allowRollback = true) => {
  const root = payload as {
    format?: string
    version?: number
    data?: { setting?: Record<string, unknown>, playList?: WebdavBackupList[] }
  }
  if (root?.format != WEBDAV_BACKUP_FORMAT) throw new Error('备份文件格式不匹配')
  if (typeof root.version != 'number' || root.version > 1) throw new Error('备份文件版本不受支持')
  const data = root.data
  if (!data || typeof data != 'object' || Array.isArray(data)) throw new Error('备份内容为空')
  if (data.setting != null && (typeof data.setting != 'object' || Array.isArray(data.setting))) throw new Error('备份中的设置格式错误')
  if (data.playList != null && !Array.isArray(data.playList)) throw new Error('备份中的歌单格式错误')

  let snapshot: string | undefined
  if (allowRollback) {
    try { snapshot = await buildWebdavBackupPayload() } catch { snapshot = undefined }
  }

  const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)
  try {
    if (Array.isArray(data.playList) && data.playList.length) {
      const lists = data.playList.map(list => ({
        ...list,
        list: filterMusicList(list.list ?? []).map((item: LX.Music.MusicInfo) => 'qualitys' in item.meta ? fixNewMusicInfoQuality(item) : item),
      }))
      const targetDefault = lists.shift()
      const targetLove = lists.shift()
      await overwriteListFull({
        defaultList: targetDefault?.list ?? [],
        loveList: targetLove?.list ?? [],
        userList: lists as any,
      })
    }

    if (data.setting && typeof data.setting == 'object') {
      const setting: Record<string, unknown> = { ...data.setting }
      const currentAgreed = appSetting['common.isAgreePact']
      if (typeof setting['common.isAgreePact'] != 'boolean' && typeof currentAgreed == 'boolean') setting['common.isAgreePact'] = currentAgreed
      updateSetting(setting as Partial<LX.AppSetting>)
    }
  } catch (error) {
    if (!allowRollback || !snapshot) throw error
    let rollbackError: unknown
    try {
      await applyWebdavBackup(JSON.parse(snapshot), false)
    } catch (e) { rollbackError = e }
    if (rollbackError) throw new Error(`恢复失败且回滚失败：${errorText(error)} / ${errorText(rollbackError)}`)
    throw new Error(`恢复失败，已回滚本地数据：${errorText(error)}`)
  }
}
