import { memo, useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'

import Button from '@/components/common/Button'
import GlassSurface, { useGlassColors } from '@/components/common/GlassSurface'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useStandaloneSettingReturn } from '@/store/setting/navigation'
import useAdaptiveLayout from '@/utils/hooks/useAdaptiveLayout'
import { useMotion } from '@/utils/useMotion'
import { MOBILE_NAV } from './BottomNav'

const NAV_ITEMS = MOBILE_NAV.filter(item => item.id != 'nav_search')
type NavId = typeof MOBILE_NAV[number]['id']

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const motion = useMotion()
  const colors = useGlassColors()
  const { isCar } = useAdaptiveLayout()
  const activeId = useNavActiveId()
  const standaloneReturn = useStandaloneSettingReturn()
  const resolvedActiveId = activeId == 'nav_setting' && standaloneReturn ? standaloneReturn : activeId
  const activeNavId = resolvedActiveId == 'download' || resolvedActiveId == 'nav_setting' ? 'nav_love' : resolvedActiveId
  const index = NAV_ITEMS.findIndex(item => item.id == activeNavId)
  const activeIndex = Math.max(0, index)
  const searchActive = resolvedActiveId == 'nav_search'
  const [width, setWidth] = useState(0)
  const slide = useRef(new Animated.Value(0)).current
  const cellWidth = width > 0 ? (width - 8) / NAV_ITEMS.length : 0
  const measured = useRef(false)
  const itemHeight = isCar ? 64 : 54
  const barHeight = isCar ? 72 : 62

  useEffect(() => {
    const target = activeIndex * cellWidth
    if (!cellWidth) return
    if (!measured.current) {
      measured.current = true
      slide.setValue(target)
      return
    }
    if (!motion) {
      slide.setValue(target)
      return
    }
    Animated.spring(slide, {
      toValue: target,
      stiffness: 380,
      damping: 32,
      mass: 0.7,
      useNativeDriver: true,
      isInteraction: false,
    }).start()
  }, [activeIndex, cellWidth, motion, slide])

  return (
    <View style={styles.row}>
      <GlassSurface
        radius={isCar ? 36 : 31}
        style={[styles.pill, { minHeight: barHeight }]}
        onLayout={event => { setWidth(event.nativeEvent.layout.width) }}
      >
        {cellWidth > 0 && index >= 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              {
                width: Math.max(0, cellWidth - 4),
                height: itemHeight,
                backgroundColor: theme['q-surface-tint'],
                borderColor: theme['q-outline'],
                transform: [{ translateX: slide }],
              },
            ]}
          />
        ) : null}
        {NAV_ITEMS.map(item => {
          const selected = item.id == activeNavId
          const color = selected ? theme['q-accent-text'] : colors.secondary
          return (
            <Button
              key={item.id}
              pressScale={0.94}
              ripple={null}
              accessibilityRole="tab"
              accessibilityLabel={t(item.label)}
              accessibilityState={{ selected }}
              onPress={() => { setNavActiveId(item.id as NavId) }}
              style={[styles.item, { height: itemHeight }]}
            >
              <Icon accessible={false} name={item.icon} selected={selected} rawSize={isCar ? 25 : 21} color={color} />
              <Text size={isCar ? 13 : 10.5} numberOfLines={1} color={color} style={selected ? styles.activeLabel : styles.label}>
                {t(item.label)}
              </Text>
            </Button>
          )
        })}
      </GlassSurface>

      <Button
        pressScale={0.94}
        ripple={null}
        accessibilityRole="tab"
        accessibilityLabel={t('mobile_search')}
        accessibilityState={{ selected: searchActive }}
        onPress={() => { setNavActiveId('nav_search') }}
        style={[styles.searchButton, { width: barHeight, height: barHeight, borderRadius: barHeight / 2 }]}
      >
        <GlassSurface radius={barHeight / 2} pointerEvents="none" style={styles.searchSurface}>
          {searchActive ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme['q-surface-tint'] }]} /> : null}
          <Icon
            accessible={false}
            name="nav-search"
            selected={searchActive}
            rawSize={isCar ? 28 : 23}
            color={searchActive ? theme['q-accent-text'] : colors.secondary}
          />
        </GlassSurface>
      </Button>
    </View>
  )
})

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  activePill: {
    position: 'absolute',
    left: 2,
    top: 4,
    borderRadius: 27,
    borderWidth: StyleSheet.hairlineWidth,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 24,
  },
  label: {
    fontWeight: '500',
  },
  activeLabel: {
    fontWeight: '700',
  },
  searchButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchSurface: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
