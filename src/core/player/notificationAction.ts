import { NativeEventEmitter, NativeModules } from 'react-native'
import commonState from '@/store/common/state'
import playerState from '@/store/player/state'
import { toggleLocalFavorite } from '@/core/localFavorite'
import { pushPlayDetailScreen } from '@/navigation/navigation'
import { popTo } from '@/navigation/utils'
import { toast } from '@/utils/tools'

const { LyricModule } = NativeModules
const ACTION_EVENT = 'luoyin-notification-action'
const pendingActions: string[] = []
let ready = false
let listenerRegistered = false
const favoriteState = { pending: false }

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
      toast(global.i18n.t(saved ? 'favorite_saved' : 'favorite_removed'))
    } catch {
      toast(global.i18n.t('favorite_default_failed'))
    } finally {
      favoriteState.pending = false
    }
    return
  }

  if (action != 'lyrics') return
  const openLyrics = (attempt = 0) => {
    const homeId = commonState.componentIds.home
    if (!homeId) {
      if (attempt < 30) setTimeout(() => { openLyrics(attempt + 1) }, 100)
      return
    }
    const detailId = commonState.componentIds.playDetail
    if (detailId) void popTo(detailId)
    else pushPlayDetailScreen(homeId)
  }
  openLyrics()
}

const enqueueAction = (action: string) => {
  if (!action) return
  if (!ready) {
    pendingActions.push(action)
    return
  }
  void handleNotificationAction(action)
}

export const initNotificationActionListener = () => {
  if (listenerRegistered) return
  listenerRegistered = true
  // The native activity persists the action before emitting it. Consuming the
  // preference here also covers a cold start where JavaScript was not ready.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const emitter = new NativeEventEmitter(LyricModule)
  emitter.addListener(ACTION_EVENT, () => {
    void LyricModule.consumePendingNotificationAction().then((action: string) => {
      enqueueAction(action)
    })
  })
}

export const flushPendingNotificationActions = async() => {
  const action = await LyricModule.consumePendingNotificationAction() as string
  if (action) pendingActions.push(action)
  ready = true
  while (pendingActions.length) {
    const next = pendingActions.shift()
    if (next) void handleNotificationAction(next)
  }
}
