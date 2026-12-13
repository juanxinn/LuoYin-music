import { APP_UPDATE } from '@/config/appUpdate'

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
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeout)
  try {
    // 时间戳避开 CDN 和浏览器对 version.json 的旧缓存。
    const response = await fetch(`${REMOTE_UPDATE_URL}?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`版本清单请求失败：${response.status}`)
    return normalize(await response.json())
  } finally {
    clearTimeout(timer)
  }
}

export const localUpdate = (): RemoteUpdate => ({
  version: APP_UPDATE.version,
  minVersion: APP_UPDATE.minVersion,
  downloadUrl: APP_UPDATE.downloadUrl,
  notes: APP_UPDATE.notes,
})
