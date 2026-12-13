import musicSdk from '@/utils/musicSdk'
import { toNewMusicInfo } from '@/utils'

/**
 * 推荐新歌数据层：走各平台匿名的「新歌」接口，未登录也能用。
 *
 * 三个平台的「新歌」接口都是固定列表；这里维护按「日期 + 音源」缓存的候选池，
 * 「换一批」从榜单扩充候选后随机抽取，且不与上一批重复。
 */
const supportedSources: LX.OnlineSource[] = ['tx', 'wy', 'kg']
const NEW_SONG_COUNT = 30
// QQ 新歌榜一次可返回 300 首；网易/酷狗按页补充
const POOL_LIMIT = 300

const fallbackBoardIds: Partial<Record<LX.OnlineSource, string>> = {
  tx: '27',
  wy: '3779629',
  kg: '31308',
}
const boardPages: Partial<Record<LX.OnlineSource, number>> = {
  tx: 1,
  wy: 3,
  kg: 3,
}

interface PoolState {
  pool: LX.Music.MusicInfoOnline[]
  currentList: LX.Music.MusicInfoOnline[]
  current: Set<string>
  expanded: boolean
}
const pools = new Map<string, PoolState>()

const getDayKey = () => {
  const date = new Date()
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

const nameKey = (music: LX.Music.MusicInfoOnline) => `${String(music.name ?? '').trim().toLowerCase()}__${String(music.singer ?? '').trim().toLowerCase()}`

const normalizeItem = (item: any): LX.Music.MusicInfoOnline | null => {
  if (!item) return null
  const music = (item as LX.Music.MusicInfoOnline).meta ? item as LX.Music.MusicInfoOnline : toNewMusicInfo(item) as LX.Music.MusicInfoOnline
  if (!music?.id || !music.name) return null
  return music
}

const normalizeList = (list: any[], limit = NEW_SONG_COUNT): LX.Music.MusicInfoOnline[] => {
  const result: LX.Music.MusicInfoOnline[] = []
  const ids = new Set<string>()
  const names = new Set<string>()
  for (const item of Array.isArray(list) ? list : []) {
    const music = normalizeItem(item)
    if (!music) continue
    const key = nameKey(music)
    if (ids.has(music.id) || names.has(key)) continue
    ids.add(music.id)
    names.add(key)
    result.push(music)
    if (result.length >= limit) break
  }
  return result
}

const mergeUnique = (base: LX.Music.MusicInfoOnline[], extra: LX.Music.MusicInfoOnline[], limit = POOL_LIMIT): LX.Music.MusicInfoOnline[] => {
  const result = [...base]
  const ids = new Set(base.map(item => item.id))
  const names = new Set(base.map(nameKey))
  for (const music of extra) {
    const key = nameKey(music)
    if (ids.has(music.id) || names.has(key)) continue
    ids.add(music.id)
    names.add(key)
    result.push(music)
    if (result.length >= limit) break
  }
  return result
}

const shuffle = <T>(items: T[]): T[] => {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

/** 随机取一批：优先从「当前没在显示」的歌里抽；不够时把当前批放回再洗牌。 */
const pickRandom = (state: PoolState, count: number): LX.Music.MusicInfoOnline[] => {
  const unseen = state.pool.filter(item => !state.current.has(item.id))
  const candidates = unseen.length >= count
    ? unseen
    : [...unseen, ...state.pool.filter(item => state.current.has(item.id))]
  const selected = shuffle(candidates).slice(0, count)
  state.currentList = selected
  state.current = new Set(selected.map(item => item.id))
  return selected
}

const safeFetch = async<T>(label: string, task: () => Promise<T>): Promise<T | null> => {
  try { return await task() } catch (error: any) {
    console.warn(`[newSong] ${label} failed: ${error?.message ?? error}`)
    return null
  }
}

const fetchFromSource = async(source: LX.OnlineSource): Promise<LX.Music.MusicInfoOnline[]> => {
  const newSong = musicSdk[source]?.newSong
  if (!newSong?.getRecommendNewsong) throw new Error('unsupported')
  const list = await newSong.getRecommendNewsong(NEW_SONG_COUNT)
  return normalizeList((Array.isArray(list) ? list : (list?.list ?? [])) as any[])
}

const fetchBoard = async(source: LX.OnlineSource, page = 1): Promise<LX.Music.MusicInfoOnline[]> => {
  const bangid = fallbackBoardIds[source]
  const leaderboard = musicSdk[source]?.leaderboard
  if (!bangid || !leaderboard?.getList) throw new Error('unsupported')
  const result = await leaderboard.getList(bangid, page)
  return normalizeList((result?.list ?? []) as any[], POOL_LIMIT)
}

/**
 * 获取指定音源的推荐新歌。优先使用平台新歌接口，失败后回退到该平台的新歌榜。
 * force 为 true（「换一批」）时从榜单扩充候选并随机抽取一批，不与上一批重复。
 */
export const getNewSongRecommend = async(source: LX.OnlineSource, force = false): Promise<LX.Music.MusicInfoOnline[]> => {
  const target = supportedSources.includes(source) ? source : 'tx'
  const key = `${getDayKey()}__${target}`
  const state = pools.get(key)
  if (!force && state?.pool.length) return state.currentList

  if (!state) {
    let list = await safeFetch('newsong', async() => fetchFromSource(target)) ?? []
    if (!list.length) list = await safeFetch('leaderboard', async() => fetchBoard(target, 1)) ?? []
    if (!list.length) throw new Error('new_song_unavailable')
    const currentList = list.slice(0, NEW_SONG_COUNT)
    pools.set(key, { pool: list, currentList, current: new Set(currentList.map(item => item.id)), expanded: false })
    return currentList
  }

  if (!state.expanded) {
    const pages = boardPages[target] ?? 1
    const extras = await Promise.all(Array.from({ length: pages }, async(_, index) => {
      return safeFetch(`leaderboard page${index + 1}`, async() => fetchBoard(target, index + 1))
    }))
    let merged = state.pool
    for (const extra of extras) {
      if (extra?.length) merged = mergeUnique(merged, extra)
    }
    state.pool = merged
    state.expanded = true
  }

  return pickRandom(state, NEW_SONG_COUNT)
}
