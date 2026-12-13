import { ScrollView, View } from 'react-native'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import Skeleton from '@/components/common/Skeleton'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'

export interface ShelfSong {
  id: string
  name: string
  singer: string
  coverUrl: string
}

interface SongShelfProps {
  title: string
  hint: string
  items: ShelfSong[]
  loading: boolean
  error: boolean
  emptyText: string
  actionLabel: string
  playAllLabel: string
  onPlayAll: () => void
  onAction: () => void
  onPlayItem: (index: number) => void
}

/** 欢迎页通用横向歌曲架：雷达推荐、推荐新歌共用同一套视觉。 */
export default ({ title, hint, items, loading, error, emptyText, actionLabel, playAllLabel, onPlayAll, onAction, onPlayItem }: SongShelfProps) => {
  const theme = useTheme()
  const t = useI18n()
  return <View style={styles.section}>
    <View style={styles.heading}>
      <View style={styles.titleBlock}>
        <Text size={19} style={styles.title} color={theme['q-text-primary']}>{title}</Text>
        <Text size={12} style={styles.hint} color={theme['q-text-secondary']} numberOfLines={2}>{hint}</Text>
      </View>
      <View style={styles.actions}>
        <Button disabled={loading || !items.length} style={[styles.chip, { backgroundColor: theme['q-surface-tint'] }]} onPress={onPlayAll}>
          <Text size={12} color={theme['q-accent-text']}>{playAllLabel}</Text>
        </Button>
        <Button disabled={loading} style={[styles.chip, { backgroundColor: theme['q-surface-raised'] }]} onPress={onAction}>
          <Text size={12} color={theme['q-text-secondary']}>{actionLabel}</Text>
        </Button>
      </View>
    </View>
    {loading
      ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} accessible accessibilityLabel={t('list_loading')}>
          {[0, 1, 2].map(index => <View key={index} style={styles.skeletonCard}>
            <Skeleton width={132} height={132} radius={14} />
            <Skeleton width="86%" height={12} style={styles.skeletonText} />
            <Skeleton width="52%" height={10} style={styles.skeletonText} />
          </View>)}
        </ScrollView>
      : error || !items.length
        ? <View style={styles.empty}>
            <Text size={13} color={theme['q-text-secondary']}>{emptyText}</Text>
            <Button style={[styles.retry, { backgroundColor: theme['q-surface-tint'] }]} onPress={onAction}>
              <Text size={13} color={theme['q-accent-text']}>{t('list_retry')}</Text>
            </Button>
          </View>
        : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} decelerationRate="fast" snapToInterval={132 + 12}>
            {items.map((item, index) => <Button
              key={item.id}
              accessibilityLabel={`${t('play')} · ${item.name} · ${item.singer}`}
              style={styles.card}
              onPress={() => { onPlayItem(index) }}
            >
              <Image url={item.coverUrl} style={styles.cover} />
              <Text numberOfLines={2} size={13} style={styles.name} color={theme['q-text-primary']}>{item.name}</Text>
              <Text numberOfLines={1} size={11} color={theme['q-text-secondary']}>{item.singer}</Text>
            </Button>)}
          </ScrollView>}
  </View>
}

const styles = createStyle({
  section: { marginTop: 22 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 12 },
  titleBlock: { flex: 1, minWidth: 180 },
  title: { fontWeight: '700' },
  hint: { marginTop: 5, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 4 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center' },
  rail: { gap: 12, paddingBottom: 8 },
  card: { width: 132, borderRadius: 14 },
  cover: { width: 132, height: 132, borderRadius: 14 },
  name: { fontWeight: '600', marginTop: 8, marginBottom: 4, lineHeight: 18 },
  skeletonCard: { width: 132 },
  skeletonText: { marginTop: 8 },
  empty: { minHeight: 150, gap: 14, alignItems: 'center', justifyContent: 'center' },
  retry: { minHeight: 44, paddingHorizontal: 20, borderRadius: 22, justifyContent: 'center' },
})
