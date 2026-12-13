<template>
  <section :class="$style.section" :aria-busy="loading">
    <header :class="$style.header">
      <div>
        <h3>{{ $t('search__radar_title') }}</h3>
        <p :class="$style.hint"><source-icon source="tx" :size="14" />{{ $t('search__radar_hint') }}</p>
      </div>
      <div v-if="connected" :class="$style.actions">
        <button type="button" :disabled="loading || !list.length" @click="playAll">{{ $t('search__newsong_play_all') }}</button>
        <button type="button" :disabled="loading" @click="load(true)">{{ $t('search__radar_more') }}</button>
      </div>
    </header>
    <div v-if="!connected" :class="$style.prompt">
      <p>{{ $t('search__radar_login') }}</p>
      <button type="button" @click="emit('login')">{{ $t('search__radar_login_action') }}</button>
    </div>
    <div v-else-if="loading" :class="$style.rail" :aria-label="$t('search__newsong_loading')">
      <div v-for="index in 6" :key="index" :class="$style.skeleton"><i /><b /><b /></div>
    </div>
    <div v-else-if="error || !list.length" :class="$style.empty" role="status">
      <p>{{ $t(error ? 'search__radar_failed' : 'search__radar_empty') }}</p>
      <button type="button" @click="load()">{{ $t('search__retry') }}</button>
    </div>
    <div v-else :class="$style.rail">
      <button
        v-for="(item, index) in list" :key="item.id" type="button" :class="$style.card"
        :title="`${item.name} - ${item.singer}`" @click="playAt(index)"
      >
        <span :class="$style.cover">
          <img v-if="item.meta.picUrl && !failed.has(item.id)" :src="item.meta.picUrl" alt="" loading="lazy" @error="failed.add(item.id)">
          <svg-icon v-else name="music" />
          <i aria-hidden="true">▶</i>
        </span>
        <strong>{{ item.name }}</strong>
        <small>{{ item.singer }}</small>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch, onBeforeUnmount } from 'vue'
import { getQQRadarSongIds } from '@renderer/utils/ipc'
import { getMusicInfos } from '@renderer/utils/musicSdk/tx/musicInfo'
import { withBrowseTimeout } from '@renderer/store/browseRequest'
import { toNewMusicInfo } from '@renderer/utils'
import { playAllFromPage, playFromPage } from '@renderer/core/player/selection'

const props = defineProps<{ connected: boolean }>()
const emit = defineEmits<{ login: [] }>()

const list = shallowRef<LX.Music.MusicInfo[]>([])
const failed = ref(new Set<string>())
const loading = ref(false)
const error = ref(false)
const page = ref(1)
const hasMore = ref(true)

// 与「推荐新歌」统一使用本地日期，避免 UTC+8 的 00:00-08:00 出现昨天的播放上下文 key
const todayKey = () => {
  const date = new Date()
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}
const listKey = computed(() => `q_radar_tx_${todayKey()}`)

let revision = 0
const fetchPage = async(target: number) => {
  const result = await getQQRadarSongIds(target)
  if (result.status != 'ok') return { list: [] as LX.Music.MusicInfo[], hasMore: false, status: result.status }
  // 一次 musicu.fcg 打包 10 首，避免 30 个并发单曲请求被 QQ 限频；15s 超时防悬挂
  const details = await withBrowseTimeout(getMusicInfos(result.ids), 15_000)
  const musics = details.map(item => toNewMusicInfo(item))
  return { list: musics, hasMore: result.hasMore, status: 'ok' as const }
}

const load = async(next = false) => {
  if (!props.connected) return
  const current = ++revision
  loading.value = true
  error.value = false
  if (!next) {
    list.value = []
    failed.value = new Set()
  }
  try {
    const target = next && hasMore.value ? page.value + 1 : 1
    const result = await fetchPage(target)
    if (current != revision) return
    if (result.status != 'ok' || !result.list.length) {
      list.value = []
      error.value = result.status == 'ok'
      page.value = 1
      hasMore.value = false
      return
    }
    page.value = target
    hasMore.value = result.hasMore
    list.value = result.list
  } catch {
    if (current == revision) {
      list.value = []
      error.value = true
    }
  } finally {
    if (current == revision) loading.value = false
  }
}

const playAll = () => {
  if (!list.value.length) return
  void playAllFromPage(listKey.value, list.value)
}
const playAt = (index: number) => {
  if (!list.value[index]) return
  void playFromPage(listKey.value, list.value, index)
}

watch(() => props.connected, connected => {
  if (connected) void load()
  else {
    revision++
    list.value = []
    page.value = 1
    hasMore.value = true
    loading.value = false
    error.value = false
  }
}, { immediate: true })
onBeforeUnmount(() => { revision++ })
</script>

<style lang="less" module>
.section { order: 3; flex-shrink: 0; margin-top: 24px; }
.header { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.header h3 { font-size: 18px; font-weight: 650; margin: 0 0 7px; color: var(--color-font); }
.hint { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--color-font-label); line-height: 1.5; margin: 0; }
.actions { display: flex; gap: 6px; flex-wrap: wrap; flex-shrink: 0; }
.actions button, .prompt button, .empty button { color: var(--color-font); background: rgb(from var(--color-font) r g b / .04); border: 1px solid transparent; border-radius: 18px; padding: 8px 13px; cursor: pointer; transition: background-color .18s ease, border-color .18s ease, color .18s ease; }
.actions button:hover:not(:disabled), .prompt button:hover, .empty button:hover { background: rgb(from var(--color-font) r g b / .08); }
.actions button:disabled { opacity: .4; cursor: default; }
.actions button:first-child { color: var(--color-primary); background: rgb(from var(--color-primary) r g b / .1); border-color: rgb(from var(--color-primary) r g b / .2); }
.prompt { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px; border-radius: 14px; background: rgb(from var(--color-font) r g b / .04); }
.prompt p { margin: 0; font-size: 13px; color: var(--color-font-label); }
.rail {
  display: flex; gap: 16px; overflow-x: auto; padding: 4px 4px 10px; scroll-snap-type: x proximity;
  scrollbar-width: none; -ms-overflow-style: none;
  &::-webkit-scrollbar { display: none; width: 0; height: 0; }
}
.rail > * { flex: 0 0 132px; scroll-snap-align: start; }
.card { min-width: 0; color: var(--color-font); background: transparent; border: 0; padding: 0; text-align: left; cursor: pointer; border-radius: 12px; }
.card:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 4px; }
.cover { position: relative; aspect-ratio: 1; display: flex; align-items: center; justify-content: center; border-radius: 12px; overflow: hidden; background: rgb(from var(--color-font) r g b / .05); }
.cover img { width: 100%; height: 100%; object-fit: cover; transition: transform .25s ease; }
.cover svg { width: 30px; height: 30px; opacity: .45; }
.cover i { position: absolute; right: 8px; bottom: 8px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: rgba(0, 0, 0, .28); color: white; font-style: normal; font-size: 23px; }
.card:hover .cover img { transform: scale(1.035); }
.card strong { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13px; line-height: 1.6; margin: 8px 0 4px; font-weight: 550; }
.card small { display: block; font-size: 11px; color: var(--color-font-label); white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.skeleton i { display: block; aspect-ratio: 1; border-radius: 12px; background: rgb(from var(--color-font) r g b / .05); }
.skeleton b { display: block; height: 10px; margin-top: 10px; border-radius: 5px; background: rgb(from var(--color-font) r g b / .05); }
.skeleton b:last-child { width: 60%; }
.empty { min-height: 140px; display: flex; align-items: center; justify-content: center; flex-direction: column; color: var(--color-font-label); gap: 12px; }
@media (max-width: 980px) { .rail > * { flex-basis: 120px; } }
@media (prefers-reduced-motion: reduce) { .cover img { transition: none; } }
</style>
