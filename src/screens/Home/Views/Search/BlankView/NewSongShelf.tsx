import { useCallback, useEffect, useRef, useState } from 'react'
import SongShelf, { type ShelfSong } from './SongShelf'
import { useI18n } from '@/lang'
import { getNewSongRecommend } from '@/core/newSongRecommend'
import { playAllFromPage, playFromPage } from '@/core/player/selection'
import type { DailyProvider } from '@/core/musicAccount/daily'

const toShelfSong = (music: LX.Music.MusicInfoOnline): ShelfSong => ({
  id: music.id,
  name: music.name,
  singer: music.singer,
  coverUrl: music.meta.picUrl ?? '',
})

/** 推荐新歌：跟随每日推荐当前音源，匿名接口即可取到。 */
export default ({ provider }: { provider: DailyProvider }) => {
  const t = useI18n()
  const [items, setItems] = useState<LX.Music.MusicInfoOnline[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const requestId = useRef(0)

  const load = useCallback(async(force: boolean) => {
    const current = ++requestId.current
    setLoading(true)
    setError(false)
    if (force) setItems([])
    try {
      const list = await getNewSongRecommend(provider, force)
      if (current != requestId.current) return
      setItems(list)
    } catch {
      if (current == requestId.current) {
        setItems([])
        setError(true)
      }
    } finally {
      if (current == requestId.current) setLoading(false)
    }
  }, [provider])

  useEffect(() => { void load(false) }, [load])

  const listKey = `q_newsong_${provider}_${new Date().toISOString().slice(0, 10)}`

  return <SongShelf
    title={t('search_newsong_title')}
    hint={t('search_newsong_hint')}
    items={items.map(toShelfSong)}
    loading={loading}
    error={error}
    emptyText={t(error ? 'search_newsong_failed' : 'search_newsong_empty')}
    actionLabel={error ? t('list_retry') : t('search_newsong_refresh')}
    playAllLabel={t('search_newsong_play_all')}
    onPlayAll={() => { void playAllFromPage(listKey, items) }}
    onAction={() => { void load(true) }}
    onPlayItem={index => { void playFromPage(listKey, items, index) }}
  />
}
