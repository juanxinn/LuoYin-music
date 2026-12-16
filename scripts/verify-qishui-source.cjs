const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')

// 用轻量 stub 承载 RN 依赖，使 qs 纯逻辑可在 Node 中验证
const fetchCalls = []
const makeFetchResponse = body => ({ promise: Promise.resolve({ statusCode: 200, body }) })

const moduleCache = {}
const loadModule = (relPath, overrides = {}) => {
  const abs = path.join(root, relPath)
  if (moduleCache[abs]) return moduleCache[abs].exports
  const code = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, allowJs: true },
    fileName: abs,
  }).outputText
  const module = { exports: {} }
  moduleCache[abs] = module
  const requireStub = id => {
    if (overrides[id]) return overrides[id]
    if (id === '../../request' || id.endsWith('/request')) {
      return { httpFetch: (url, options) => { fetchCalls.push({ url, options }); return makeFetchResponse(global.__qsResponse || {}) } }
    }
    if (id === '../utils') return { formatSingerName: (v, key = 'name', join = '、') => Array.isArray(v) ? v.map(i => i[key]).filter(Boolean).join(join) : String(v ?? '') }
    if (id === '../../index' || id === './index') return { sizeFormate: n => `${Math.round(n / 1024)}K`, formatPlayTime: s => { const m = Math.floor(s / 60); const ss = s % 60; return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` }, formatPlayCount: n => String(n) }
    if (id === 'react-native-quick-md5') return { stringMd5: s => s }
    if (id.startsWith('.')) {
      const local = path.posix.join(path.posix.dirname(relPath), id)
      return loadModule(local.endsWith('.js') || local.endsWith('.ts') ? local : local + '.js')
    }
    throw new Error('unexpected require: ' + id)
  }
  const context = { module, exports: module.exports, require: requireStub, console, Buffer, Date, Math, encodeURIComponent, parseInt, String, Number, Array, Object, Set, Promise, RegExp, Error, setTimeout }
  vm.runInNewContext(code, context, { filename: abs })
  return module.exports
}

const util = loadModule('src/utils/musicSdk/qs/util.js')
const musicUrl = loadModule('src/utils/musicSdk/qs/musicUrl.js')

test('汽水源使用 Web/SEO 免签端点，参数齐全', () => {
  assert.equal(util.API_BASE, 'https://api.qishui.com/luna')
  assert.match(util.SEO_BASE, /beta-luna\.douyin\.com\/luna\/h5\/seo_track/)
  const searchUrl = util.buildUrl(`${util.API_BASE}/pc/search/track`, {
    ...util.commonParams(), q: '测试', cursor: 0, count: 20, search_id: util.newSearchId(), search_method: 'input',
  })
  const parsed = new URL(searchUrl)
  assert.equal(parsed.pathname, '/luna/pc/search/track')
  assert.equal(parsed.searchParams.get('q'), '测试')
  assert.equal(parsed.searchParams.get('device_platform'), 'web')
  assert.equal(parsed.searchParams.get('aid'), '386088')
  assert.equal(parsed.searchParams.get('cursor'), '0')
  assert.match(parsed.searchParams.get('search_id'), /^[0-9a-f-]{36}$/)
})

test('汽水曲目过滤产出统一歌曲结构，封面与音质符号齐全', () => {
  const track = {
    id: '7079108541549643812',
    name: '测试歌曲',
    duration: 236000,
    artists: [{ name: '歌手甲' }, { name: '歌手乙' }],
    album: { id: 'album1', name: '专辑', url_cover: { urls: [], uri: 'test-uri', template_prefix: 'tplv-test' } },
    bit_rates: [{ quality: 'higher', size: 9_437_184 }],
  }
  const info = util.filterTrack(track)
  assert.equal(info.source, 'qs')
  assert.equal(info.songmid, '7079108541549643812')
  assert.equal(info.singer, '歌手甲、歌手乙')
  assert.equal(info.interval, '03:56')
  assert.equal(info.img, 'https://p3-luna.douyinpic.com/img/test-uri~tplv-test-resize:960:960.png')
  assert.equal(info.types.map(t => t.type).join(','), '128k')
})

test('pickTracks 兼容 media_resources 与 result_groups 两种响应', () => {
  const track = { id: '1', name: 'a', duration: 1000, artists: [], album: {} }
  const list = util.pickTracks({
    media_resources: [{ type: 'track', entity: { track_wrapper: { track } } }, { type: 'playlist', entity: {} }],
    result_groups: [{ data: [{ entity: { track: { id: '2', name: 'b' } } }, { entity: { track: { id: '1' } } }] }],
  })
  assert.equal(list.map(t => t.id).join(','), '1,2')
})

test('汽水逐字歌词解析为 LRC 与逐字行', () => {
  const lyric = loadModule('src/utils/musicSdk/qs/lyric.js')
  const result = lyric.parseLyric('[1000,3500]歌<1000,1500>词<1500,1800>[5000,7000]第二句')
  assert.equal(result.lyric.split('\n')[0], '[00:01.00]歌词')
  assert.match(result.lxlyric.split('\n')[0], /^\[00:01\.00\]<000,500>歌<500,300>词/)
  assert.equal(result.lyric.split('\n')[1], '[00:05.00]第二句')
})

test('音质映射按汽水 bitrate quality 归一化，选材优先命中目标档位', () => {
  assert.equal(musicUrl.normalizeQuality('higher'), '320k')
  assert.equal(musicUrl.normalizeQuality('lossless'), 'flac')
  assert.equal(musicUrl.normalizeQuality('unknown'), '128k')
  const infos = [
    { main_play_url: 'https://a/128', quality: 'medium' },
    { main_play_url: 'https://a/320', quality: 'higher' },
  ]
  assert.equal(musicUrl.pickPlayInfo({ audio_info: { play_info_list: infos } }, '320k').url, 'https://a/320')
  assert.equal(musicUrl.pickPlayInfo({ audio_info: { play_info_list: infos } }, '128k').url, 'https://a/128')
})

test('榜单内置四个官方榜，歌单详情/搜索/歌词/播放能力均已注册', () => {
  const index = loadModule('src/utils/musicSdk/qs/index.js')
  const sdkSrc = fs.readFileSync(path.join(root, 'src/utils/musicSdk/index.js'), 'utf8')
  const typesSrc = fs.readFileSync(path.join(root, 'src/types/common.d.ts'), 'utf8')
  const logo = fs.readFileSync(path.join(root, 'src/components/SourceLogo.tsx'), 'utf8')
  assert.equal(index.default.leaderboard.list.length, 4)
  assert.equal(index.default.leaderboard.list.map(b => b.bangid).join(','), '7036274230471712007,7060812597884869927,7061475546400005410,7415959718721494311')
  for (const key of ['musicSearch', 'songList', 'leaderboard', 'hotSearch', 'tipSearch', 'getMusicUrl', 'getLyric', 'getPic', 'getMusicDetailPageUrl']) {
    assert.ok(index.default[key], `missing capability: ${key}`)
  }
  assert.match(sdkSrc, /import qs from '\.\/qs'/)
  assert.match(sdkSrc, /name: '汽水音乐'/)
  assert.match(typesSrc, /'qs'/)
  assert.match(logo, /qs: \{ label: '汽水音乐'/)
})

test('三语语言包包含汽水音源名称', () => {
  for (const lang of ['zh-cn', 'zh-tw', 'en-us']) {
    const json = JSON.parse(fs.readFileSync(path.join(root, `src/lang/${lang}.json`), 'utf8'))
    assert.ok(json.source_real_qs, `${lang} missing source_real_qs`)
    assert.ok(json.source_alias_qs, `${lang} missing source_alias_qs`)
  }
})
