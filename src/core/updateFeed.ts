import { APP_UPDATE } from '@/config/appUpdate'
import { httpGet } from '@/utils/request'

/** 落音远程版本清单；只读公开 JSON，不携带账号信息。 */
export const REMOTE_UPDATE_URL = 'https://luoyin.xxxsc.com/android/version.json'

export interface RemoteUpdate {
  version: string
  minVersion: string
  downloadUrl: string
  notes: string
  versionCode?: number
  publishedAt?: string
}

const VERSION_RE = /^\d+\.\d+\.\d+$/
const isHttpUrl = (value: unknown): value is string => typeof value == 'string' && value.startsWith('https://') && value.length > 8
const validVersion = (value: unknown): value is string => typeof value == 'string' && VERSION_RE.test(value)

const requestJson = async(url: string, timeout: number) => new Promise<any>((resolve, reject) => {
  httpGet(url, { timeout, format: 'json' }, (err: any, response: any, body: any) => {
    if (err || response?.statusCode != 200) reject(err ?? new Error(`版本清单请求失败：${response?.statusCode ?? 'network'}`))
    else resolve(body)
  })
})

const normalize = (data: any): RemoteUpdate => {
  if (!validVersion(data?.version)) throw new Error('版本清单缺少有效的 version')
  if (!isHttpUrl(data?.downloadUrl)) throw new Error('版本清单缺少有效的 downloadUrl')
  const minVersion = validVersion(data?.minVersion) ? data.minVersion : data.version
  const notes = typeof data?.notes == 'string' ? data.notes : ''
  return {
    version: data.version,
    minVersion,
    downloadUrl: data.downloadUrl,
    notes,
    versionCode: typeof data?.versionCode == 'number' ? data.versionCode : undefined,
    publishedAt: typeof data?.publishedAt == 'string' ? data.publishedAt : undefined,
  }
}

export const fetchRemoteUpdate = async(timeout = 4500): Promise<RemoteUpdate> => {
  // 时间戳避开 CDN 对 version.json 的旧缓存。
  return normalize(await requestJson(`${REMOTE_UPDATE_URL}?t=${Date.now()}`, timeout))
}

export const localUpdate = (): RemoteUpdate => ({
  version: APP_UPDATE.version,
  minVersion: APP_UPDATE.minVersion,
  downloadUrl: APP_UPDATE.downloadUrl,
  notes: APP_UPDATE.notes,
})
