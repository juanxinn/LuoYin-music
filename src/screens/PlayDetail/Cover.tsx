import { memo, useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import PagerView from 'react-native-pager-view'

import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useNavigationBarHeight, useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useWindowSize, useLayout } from '@/utils/hooks'
import { useNavigationComponentDidAppear } from '@/navigation'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import commonState from '@/store/common/state'
import { useTrackChangeAnimation } from '@/components/player/useTrackChangeAnimation'
import { useCoverPlayScale } from '@/components/player/useCoverPlayScale'
import { qFloatingShadow, Q_UI } from '@/theme/ui'
import { getLyricFontFamily } from '@/core/lyricFont'
import { isInstrumental } from '@/utils/lyricStatus'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useMotion } from '@/utils/useMotion'
import Header, { HEADER_HEIGHT } from './Vertical/components/Header'
import ImmersivePlayBg from './Vertical/ImmersivePlayBg'
import PlayInfo from './Vertical/Player/components/PlayInfo'
import ControlBtn from './Vertical/Player/components/ControlBtn'
import MoreBtn from './Vertical/Player/components/MoreBtn'
import Lyric from './Vertical/Lyric'
import { SongMetadata } from './components/SongActions'
import TimedLyricText, { matchingWords, useTimedLines } from './components/TimedLyricText'
import useKeepLyricsAwake from './useKeepLyricsAwake'
import useLyricPager from './useLyricPager'
import type { PagedPlayerProps } from './index'

const SHADE_STOPS = [0.10, 0.18, 0.28, 0.42]

const CoverArt = ({ componentId, size }: { componentId: string, size: number }) => {
  const music = usePlayerMusicInfo()
  const theme = useTheme()
  const [ready, setReady] = useState(!!commonState.componentIds.playDetail)
  useNavigationComponentDidAppear(componentId, () => { setReady(true) })
  const scale = useCoverPlayScale(ready)
  const transition = useTrackChangeAnimation(music.pic, 0)
  return <Animated.View style={[styles.artShadow, qFloatingShadow, { width: size, height: size, opacity: transition.opacity, transform: [{ scale }] }]}>
    <View style={[styles.artFrame, { width: size, height: size, borderColor: theme['q-outline'] }]}>
      <Image url={music.pic} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={styles.artShade}>
        {SHADE_STOPS.map((opacity, index) => <View key={index} style={[styles.shadeStop, { backgroundColor: `rgba(0,0,0,${opacity})` }]} />)}
      </View>
      <View pointerEvents="box-none" style={styles.artInfo}>
        <Text size={20} numberOfLines={1} style={styles.artTitle} color="#ffffff">{music.name}</Text>
        <SongMetadata size={13} />
        {music.album && music.album != music.name ? <SongMetadata album size={11} /> : null}
      </View>
    </View>
  </Animated.View>
}

const LyricWindow = () => {
  const t = useI18n()
  const theme = useTheme()
  const music = usePlayerMusicInfo()
  const fontSize = useSettingValue('playDetail.vertical.style.lrcFontSize')
  const fontFamily = getLyricFontFamily(useSettingValue('playDetail.style.font'))
  const lines = useLrcSet()
  const { line } = useLrcPlay()
  const timed = useTimedLines(music.lxlrc)
  const instrumental = isInstrumental({ title: music.name, lyric: music.lrc })
  const visible = instrumental || !lines.length ? [] : [line - 1, line, line + 1].filter(index => index >= 0 && index < lines.length)
  const size = Math.max(14, Math.min(20, fontSize / 10 + 5))

  if (!visible.length) return <View style={styles.lyricEmpty}>
    <Text size={14} color={theme['q-text-secondary']}>{t(instrumental ? 'mobile_instrumental' : 'mobile_no_lyrics')}</Text>
  </View>

  return <View style={styles.lyricWindow}>
    {visible.map(index => {
      const item = lines[index]
      const current = index == line
      return <Pressable key={index} hitSlop={4} accessibilityRole="button" onPress={() => { global.app_event.setProgress(item.time) }} style={styles.lyricRow}>
        <TimedLyricText words={current ? matchingWords(timed, item) : undefined} time={item.time}>
          <Text size={size} numberOfLines={1} style={[styles.lyricText, { fontFamily }]} color={current ? theme['q-lyric-sung'] : theme['q-lyric-pending']}>{item.text}</Text>
        </TimedLyricText>
      </Pressable>
    })}
  </View>
}

const PageDot = ({ active }: { active: boolean }) => {
  const motion = useMotion()
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current
  useEffect(() => {
    progress.stopAnimation()
    if (motion) Animated.spring(progress, { toValue: active ? 1 : 0, ...Q_UI.motion.settle, useNativeDriver: false }).start()
    else progress.setValue(active ? 1 : 0)
    return () => { progress.stopAnimation() }
  }, [active, motion, progress])
  return <Animated.View style={{
    width: progress.interpolate({ inputRange: [0, 1], outputRange: [5, 16], extrapolate: 'clamp' }),
    height: 4,
    borderRadius: 2,
    backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.92)'], extrapolate: 'clamp' }),
  }} />
}

export default memo(({ componentId, page, onPageChange }: PagedPlayerProps) => {
  const t = useI18n()
  const { width: winWidth, height: winHeight } = useWindowSize()
  const statusBarHeight = useStatusbarHeight()
  const navBarHeight = useNavigationBarHeight()
  const { onLayout, height: stageHeight } = useLayout(true)
  const pagerRef = useRef<PagerView>(null)
  const { lyricVisible, onPageScrollStateChanged } = useLyricPager(page)
  useKeepLyricsAwake(page == 1)

  const size = stageHeight > 0
    ? Math.max(140, Math.min(winWidth - 56, stageHeight - 12, 420))
    : Math.max(140, Math.min(winWidth * 0.76, (winHeight - statusBarHeight - HEADER_HEIGHT) * 0.52, 420))

  return <>
    <ImmersivePlayBg lyricActive={page == 1} />
    <Header />
    <View style={[styles.container, navBarHeight > 0 && { paddingBottom: Math.max(0, navBarHeight - 4) }]}>
      <PagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={page}
        offscreenPageLimit={1}
        onPageSelected={({ nativeEvent }) => { onPageChange(nativeEvent.position) }}
        onPageScrollStateChanged={onPageScrollStateChanged}
      >
        <View key="cover" collapsable={false} style={styles.pageCell}>
          <View style={styles.stage} onLayout={onLayout}>
            <View style={styles.coverCenter}><CoverArt componentId={componentId} size={size} /></View>
          </View>
          <LyricWindow />
        </View>
        <View key="lyrics" collapsable={false} style={styles.pageCell}>
          <Lyric active={lyricVisible} immersive />
        </View>
      </PagerView>
      <View style={styles.pageDots}>
        {([t('play_detail_page_cover'), t('play_detail_page_lyric')] as const).map((label, index) => (
          <Button
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: page == index }}
            ripple={null}
            style={styles.pageDotBtn}
            onPress={() => { pagerRef.current?.setPage(index) }}
          >
            <PageDot active={page == index} />
          </Button>
        ))}
      </View>
      <View style={styles.player} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
        <View style={styles.progress}><PlayInfo /></View>
        <ControlBtn />
        <MoreBtn />
      </View>
    </View>
  </>
})

const styles = StyleSheet.create({
  container: { flex: 1 },
  pager: { flex: 1 },
  pageCell: { flex: 1 },
  stage: { flex: 1, justifyContent: 'center' },
  coverCenter: { alignItems: 'center' },
  artShadow: { borderRadius: 16 },
  artFrame: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  artShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%' },
  shadeStop: { flex: 1 },
  artInfo: { position: 'absolute', left: 16, right: 16, bottom: 14 },
  artTitle: { fontWeight: '700', marginBottom: 6, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 4 },
  lyricWindow: { height: 124, justifyContent: 'center', paddingHorizontal: 28 },
  lyricEmpty: { height: 124, alignItems: 'center', justifyContent: 'center' },
  lyricRow: { height: 40, justifyContent: 'center' },
  lyricText: { fontWeight: '700', textAlign: 'center' },
  pageDots: { height: 18, alignSelf: 'center', flexDirection: 'row', alignItems: 'center' },
  pageDotBtn: { width: 32, height: 18, alignItems: 'center', justifyContent: 'center' },
  player: { paddingHorizontal: 24, paddingBottom: 8, marginBottom: 4 },
  progress: { height: 44 },
})
