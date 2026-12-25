import { NativeEventEmitter, NativeModules } from 'react-native'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { getFavoriteListId, toggleLocalFavorite } from '@/core/localFavorite'
import { getListMusics } from '@/utils/data'
import { checkDesktopLyricOverlayPermission, hideDesktopLyric, showDesktopLyric } from '@/core/desktopLyric'
import { updateSetting } from '@/core/common'
import { toast } from '@/utils/tools'

const { LyricModule } = NativeModules
const ACTION_EVENT = 'luoyin-notification-action'
const pendingActions: string[] = []
let ready = false
let listenerRegistered = false
let processingActions = false
let pendingActionRead = Promise.resolve()
let favoriteSyncSequence = 0
const favoriteState = { pending: false }

const getCurrentMusicInfo = () => {
  const current = playerState.playMusicInfo.musicInfo
  if (!current) return null
  return 'progress' in current ? current.metadata.musicInfo : current
}

const setMediaActionState = async(action: 'favorite' | 'lyrics', enabled: boolean) => {
  try {
    await LyricModule.setMediaActionState(action, enabled)
  } catch {}
}

const syncFavoriteActionState = async() => {
  const sequence = ++favoriteSyncSequence
  const musicInfo = getCurrentMusicInfo()
  if (!musicInfo) {
    await setMediaActionState('favorite', false)
    return
  }
  try {
    const favorites = await getListMusics(getFavoriteListId())
    if (sequence != favoriteSyncSequence) return
    const current = getCurrentMusicInfo()
    if (!current || current.id != musicInfo.id || current.source != musicInfo.source) return
    await setMediaActionState('favorite', favorites.some(music => music.id == musicInfo.id))
  } catch {}
}

const handleNotificationAction = async(action: string) => {
  if (action == 'favorite') {
    if (favoriteState.pending) return
    const current = playerState.playMusicInfo.musicInfo
    if (!current) {
      toast(global.i18n.t('favorite_default_failed'))
      return
    }
    const musicInfo = 'progress' in current ? current.metadata.musicInfo : current
    favoriteState.pending = true
    try {
      const saved = await toggleLocalFavorite(musicInfo)
      await setMediaActionState('favorite', saved)
      toast(global.i18n.t(saved ? 'favorite_saved' : 'favorite_removed'))
    } catch {
      toast(global.i18n.t('favorite_default_failed'))
    } finally {
      favoriteState.pending = false
    }
    return
  }

  if (action != 'lyrics') return
  try {
    if (settingState.setting['desktopLyric.enable']) {
      await hideDesktopLyric()
      updateSetting({ 'desktopLyric.enable': false })
      await setMediaActionState('lyrics', false)
      return
    }
    try {
      await checkDesktopLyricOverlayPermission()
    } catch {
      toast(global.i18n.t('desktop_lyric_enable_failed'))
      return
    }
    await showDesktopLyric()
    updateSetting({ 'desktopLyric.enable': true })
    await setMediaActionState('lyrics', true)
  } catch {
    toast(global.i18n.t('desktop_lyric_enable_failed'))
  }
}

const drainActions = async() => {
  if (!ready || processingActions) return
  processingActions = true
  try {
    while (pendingActions.length) {
      const action = pendingActions.shift()
      if (action) await handleNotificationAction(action)
    }
  } finally {
    processingActions = false
    if (ready && pendingActions.length) void drainActions()
  }
}

const consumePendingActions = async() => {
  pendingActionRead = pendingActionRead.catch(() => {}).then(async() => {
    const actions = await LyricModule.consumePendingNotificationAction() as string
    if (actions) pendingActions.push(...actions.split('\n').filter(Boolean))
    void drainActions()
  })
  await pendingActionRead
}

export const initNotificationActionListener = () => {
  if (listenerRegistered) return
  listenerRegistered = true
  // Actions are persisted by the native broadcast receiver before it signals JS.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const emitter = new NativeEventEmitter(LyricModule)
  emitter.addListener(ACTION_EVENT, () => {
    void consumePendingActions()
  })
  global.state_event.on('playMusicInfoChanged', () => { void syncFavoriteActionState() })
  global.app_event.on('myListMusicUpdate', () => { void syncFavoriteActionState() })
  global.state_event.on('mylistUpdated', () => { void syncFavoriteActionState() })
  global.state_event.on('configUpdated', (keys) => {
    if (keys.includes('list.favoriteTargetId')) void syncFavoriteActionState()
    if (keys.includes('desktopLyric.enable')) void setMediaActionState('lyrics', settingState.setting['desktopLyric.enable'])
  })
}

export const flushPendingNotificationActions = async() => {
  await consumePendingActions()
  ready = true
  void syncFavoriteActionState()
  void setMediaActionState('lyrics', settingState.setting['desktopLyric.enable'])
  void drainActions()
}
