import { useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import SongShelf, { type ShelfSong } from './SongShelf'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { useNavigationComponentDidAppear } from '@/navigation'
import { pushMusicAccountScreen } from '@/navigation/navigation'
import commonState from '@/store/common/state'
import { getQQRadarSongs } from '@/core/musicAccount/daily'
import { playAllFromPage, playFromPage } from '@/core/player/selection'

const toShelfSong = (music: LX.Music.MusicInfoOnline): ShelfSong => ({
  id: music.id,
  name: music.name,
  singer: music.singer,
  coverUrl: music.meta.picUrl ?? '',
})

/** 雷达歌曲：依赖 QQ 音乐登录，未登录时展示登录入口。 */
export default () => {
  const t = useI18n()
  const theme = useTheme()
  const [items, setItems] = useState<LX.Music.MusicInfoOnline[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [loginRequired, setLoginRequired] = useState(false)
  const hasMoreRef = useRef(true)
  const requestId = useRef(0)

  const load = useCallback(async(next: boolean) => {
    const current = ++requestId.current
    setLoading(true)
    setError(false)
    try {
      const result = await getQQRadarSongs(!next || !hasMoreRef.current)
      if (current != requestId.current) return
      setLoginRequired(false)
      hasMoreRef.current = result.hasMore
      setItems(result.list)
      setError(result.list.length == 0)
    } catch (err: any) {
      if (current != requestId.current) return
      if (err?.message == 'login_required') {
        setLoginRequired(true)
        setItems([])
      } else {
        setItems([])
        setError(true)
      }
    } finally {
      if (current == requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => { void load(false) }, [load])

  const resume = useCallback(() => {
    if (loginRequired) void load(false)
  }, [load, loginRequired])
  useNavigationComponentDidAppear(commonState.componentIds.home ?? '', resume)

  // 与推荐新歌统一使用本地日期（UTC 口径在 UTC+8 的 00:00-08:00 会是前一天）
  const now = new Date()
  const listKey = `q_radar_tx_${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`

  if (loginRequired) {
    return <View style={styles.section}>
      <Text size={19} style={styles.title} color={theme['q-text-primary']}>{t('search_radar_title')}</Text>
      <Text size={12} style={styles.hint} color={theme['q-text-secondary']}>{t('search_radar_hint')}</Text>
      <View style={styles.prompt}>
        <Text size={13} style={styles.promptText} color={theme['q-text-secondary']}>{t('search_radar_login')}</Text>
        <Button style={[styles.loginButton, { backgroundColor: theme['q-surface-tint'] }]} onPress={() => { if (commonState.componentIds.home) pushMusicAccountScreen(commonState.componentIds.home, 'tx') }}>
          <Text size={13} color={theme['q-accent-text']}>{t('search_radar_login_action')}</Text>
        </Button>
      </View>
    </View>
  }

  return <SongShelf
    title={t('search_radar_title')}
    hint={t('search_radar_hint')}
    items={items.map(toShelfSong)}
    loading={loading}
    error={error}
    emptyText={t(error ? 'search_radar_failed' : 'search_radar_empty')}
    actionLabel={error ? t('list_retry') : t('search_radar_refresh')}
    playAllLabel={t('search_newsong_play_all')}
    onPlayAll={() => { void playAllFromPage(listKey, items) }}
    onAction={() => { void load(true) }}
    onPlayItem={index => { void playFromPage(listKey, items, index) }}
  />
}

const styles = createStyle({
  section: { marginTop: 22 },
  title: { fontWeight: '700' },
  hint: { marginTop: 5, lineHeight: 18, marginBottom: 12 },
  prompt: { minHeight: 92, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: 'rgba(127,127,127,0.08)' },
  promptText: { flex: 1, lineHeight: 19 },
  loginButton: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center' },
})
