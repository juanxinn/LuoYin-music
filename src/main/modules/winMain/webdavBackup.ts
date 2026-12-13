import { safeStorage } from 'electron'
import fetch from 'node-fetch'
import getStore from '@main/utils/store'

export interface WebdavBackupConfig {
  url: string
  username: string
  password: string
  path: string
}

export interface WebdavBackupConfigView {
  url: string
  username: string
  path: string
  configured: boolean
  lastUploadAt: number
  lastUploadSize: number
}

export interface WebdavBackupUploadResult {
  uploadedAt: number
  size: number
  fileName: string
}

export interface WebdavBackupDownloadResult {
  payload: unknown
  lastModified: number
}

const STORE_NAME = 'webdav_backup_credentials'
const CONFIG_KEY = 'config'
const LAST_UPLOAD_KEY = 'lastUpload'
const DEFAULT_PATH = '/QMusic'
const BACKUP_FILE = 'qmusic-backup.json'
const REQUEST_TIMEOUT = 20000

const ensureStorage = () => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('系统安全存储不可用')
}

const normalizePath = (path: string) => {
  const cleaned = String(path ?? '').trim().replace(/^\/+|\/+$/g, '')
  if (!cleaned) return DEFAULT_PATH
  if (!/^[\p{L}\p{N}/_\-. ]+$/u.test(cleaned) || cleaned.includes('..')) throw new Error('备份目录只能使用文字、数字、/、_ 和 -')
  return `/${cleaned}`
}

const validateUrl = (url: string) => {
  if (!url) throw new Error('请填写 WebDAV 地址')
  let endpoint: URL
  try {
    endpoint = new URL(url)
  } catch {
    throw new Error('请填写有效的 WebDAV 地址')
  }
  if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname))) throw new Error('WebDAV 地址必须使用 HTTPS')
  return url.replace(/\/+$/, '')
}

const readConfig = (): WebdavBackupConfig | null => {
  const saved = getStore(STORE_NAME).get<string>(CONFIG_KEY)
  if (!saved) return null
  ensureStorage()
  try {
    return JSON.parse(safeStorage.decryptString(Buffer.from(saved, 'base64'))) as WebdavBackupConfig
  } catch {
    return null
  }
}

const persistConfig = (config: WebdavBackupConfig) => {
  ensureStorage()
  getStore(STORE_NAME).set(CONFIG_KEY, safeStorage.encryptString(JSON.stringify(config)).toString('base64'))
}

const requireConfig = (): WebdavBackupConfig => {
  const config = readConfig()
  if (!config?.url) throw new Error('请先配置 WebDAV 备份')
  return config
}

const readLastUpload = () => {
  const saved = getStore(STORE_NAME).get<{ uploadedAt: number, size: number }>(LAST_UPLOAD_KEY)
  return { uploadedAt: saved?.uploadedAt ?? 0, size: saved?.size ?? 0 }
}

export const getWebdavBackupConfig = (): WebdavBackupConfigView => {
  const config = readConfig()
  const { uploadedAt, size } = readLastUpload()
  return {
    url: config?.url ?? '',
    username: config?.username ?? '',
    path: config?.path ?? DEFAULT_PATH,
    configured: Boolean(config?.url),
    lastUploadAt: uploadedAt,
    lastUploadSize: size,
  }
}

export const saveWebdavBackupConfig = (input: Partial<WebdavBackupConfig>): WebdavBackupConfigView => {
  const previous = readConfig()
  const url = validateUrl(String(input.url ?? '').trim())
  const username = String(input.username ?? '').trim()
  // 密码留空表示沿用已保存的密码，避免前端回填明文
  const password = input.password ? String(input.password) : (previous?.password ?? '')
  if (!username || !password) throw new Error('请填写 WebDAV 用户名和密码')
  persistConfig({ url, username, password, path: normalizePath(String(input.path ?? DEFAULT_PATH)) })
  return getWebdavBackupConfig()
}

const authHeader = (config: WebdavBackupConfig) => `Basic ${Buffer.from(`${config.username}:${config.password}`).toString('base64')}`

const encodeSegments = (path: string) => path.split('/').filter(Boolean).map(encodeURIComponent).join('/')

const backupFileUrl = (config: WebdavBackupConfig, fileName = BACKUP_FILE) => `${config.url}/${encodeSegments(config.path)}/${encodeURIComponent(fileName)}`

const request = async(config: WebdavBackupConfig, method: string, url: string, options: { body?: string, headers?: Record<string, string>, allowMissing?: boolean } = {}) => {
  let response
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: authHeader(config),
        ...(options.headers ?? {}),
      },
      body: options.body,
      timeout: REQUEST_TIMEOUT,
    })
  } catch (error: any) {
    throw new Error(`无法连接 WebDAV：${error?.message ?? error}`)
  }
  if (response.status === 401 || response.status === 403) throw new Error('WebDAV 用户名或密码错误')
  if (options.allowMissing && response.status === 404) return null
  if (!response.ok && response.status !== 405) throw new Error(`WebDAV ${method} 失败 (${response.status})`)
  return response
}

const ensureDirectory = async(config: WebdavBackupConfig, dirPath: string) => {
  const parts = dirPath.split('/').filter(Boolean)
  for (let index = 1; index <= parts.length; index++) {
    const url = `${config.url}/${parts.slice(0, index).map(encodeURIComponent).join('/')}`
    // 405 表示目录已存在，request 已放行
    await request(config, 'MKCOL', url)
  }
}

export const testWebdavBackup = async(): Promise<{ ok: boolean, message: string }> => {
  const config = requireConfig()
  const response = await request(config, 'PROPFIND', `${config.url}/`, { headers: { Depth: '0' } })
  if (!response) throw new Error('WebDAV 地址不可用')
  return { ok: true, message: '连接成功' }
}

export const uploadWebdavBackup = async(payload: string): Promise<WebdavBackupUploadResult> => {
  const config = requireConfig()
  if (typeof payload != 'string' || !payload) throw new Error('备份内容为空')
  let parsed: { format?: string }
  try {
    parsed = JSON.parse(payload)
  } catch {
    throw new Error('备份内容格式错误')
  }
  if (parsed?.format != 'qmusic-webdav-backup') throw new Error('备份内容格式错误')

  await ensureDirectory(config, config.path)
  // 覆盖前把云端旧版本留一份 .bak：上传中断或写坏时仍有上一份可用。
  // 这一步是非关键的，失败不能阻断本次上传。
  try {
    const previous = await request(config, 'GET', backupFileUrl(config), { allowMissing: true })
    if (previous) {
      const previousText = await previous.text()
      if (previousText && previousText != payload) {
        await request(config, 'PUT', backupFileUrl(config, `${BACKUP_FILE}.bak`), {
          body: previousText,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        })
      }
    }
  } catch { /* 保留历史失败时继续正常上传 */ }
  const size = Buffer.byteLength(payload, 'utf8')
  await request(config, 'PUT', backupFileUrl(config), {
    body: payload,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(size) },
  })
  const uploadedAt = Date.now()
  getStore(STORE_NAME).set(LAST_UPLOAD_KEY, { uploadedAt, size })
  return { uploadedAt, size, fileName: BACKUP_FILE }
}

export const downloadWebdavBackup = async(fileName = BACKUP_FILE): Promise<WebdavBackupDownloadResult | null> => {
  const config = requireConfig()
  const response = await request(config, 'GET', backupFileUrl(config, fileName), { allowMissing: true })
  if (!response) return null
  const text = await response.text()
  if (!text) throw new Error('云端备份文件为空')
  let payload: any
  try {
    payload = JSON.parse(text)
  } catch {
    throw new Error('云端备份文件已损坏')
  }
  if (payload?.format != 'qmusic-webdav-backup' || !payload?.data) throw new Error('云端备份文件格式不匹配')
  const lastModified = Number(payload.createdAt) || 0
  return { payload, lastModified }
}
