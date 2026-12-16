import { httpFetch } from '../../request'
import { API_BASE, SEO_BASE, buildUrl, commonParams } from './util'

const lineReg = /^\[(\d+),(\d+)\](.*)$/
const wordReg = /<(\d+),(\d+)>/g

/**
 * 汽水逐字歌词 -> LRC + 逐字(lxlyric)
 * 原始行形如：[1000,3000]歌<0,500>词<500,600>
 */
export const parseLyric = raw => {
  if (!raw || typeof raw !== 'string') return { lyric: '', lxlyric: '' }
  const lrcLines = []
  const lxLines = []
  const pad = (n, len = 2) => String(n).padStart(len, '0')

  // 平台偶尔把多条歌词拼在同一行，按非行首的时间标签切成多行（不用 lookbehind，兼容 Hermes）
  const normalized = raw.replace(/\r/g, '').replace(/\[(\d+),(\d+)\]/g, (match, _a, _b, offset, source) => {
    return offset > 0 && source[offset - 1] !== '\n' ? `\n${match}` : match
  })
  normalized.split('\n').forEach(line => {
    const trimmed = line.trim()
    if (!trimmed) return
    const match = lineReg.exec(trimmed)
    if (!match) {
      // 已是标准 LRC 的行直接保留
      if (/^\[\d{1,2}:\d{2}/.test(trimmed)) lrcLines.push(trimmed)
      return
    }
    const start = parseInt(match[1], 10)
    const content = match[3]
    const mm = Math.floor(start / 60000)
    const ss = Math.floor((start % 60000) / 1000)
    const cs = Math.floor((start % 1000) / 10)
    const timeTag = `[${pad(mm)}:${pad(ss)}.${pad(cs)}]`

    const plain = content.replace(wordReg, '')
    if (plain.trim()) lrcLines.push(`${timeTag}${plain}`)

    const words = []
    let lastIndex = 0
    let wordMatch
    wordReg.lastIndex = 0
    while ((wordMatch = wordReg.exec(content)) !== null) {
      const text = content.slice(lastIndex, wordMatch.index)
      const wordStart = parseInt(wordMatch[1], 10)
      const wordEnd = parseInt(wordMatch[2], 10)
      // 汽水逐字标签为 <起始毫秒,结束毫秒>，时长需相减得出
      const offset = wordStart - start
      const duration = Math.max(0, wordEnd - wordStart)
      if (text) words.push({ offset: Math.max(0, offset), dur: duration, text })
      lastIndex = wordMatch.index + wordMatch[0].length
    }
    const tail = content.slice(lastIndex)
    if (tail) words.push({ offset: words.length ? words[words.length - 1].offset + words[words.length - 1].dur : 0, dur: 0, text: tail })

    if (words.length) {
      const lx = words.map(w => `<${pad(w.offset, 3)},${pad(w.dur, 3)}>${w.text}`).join('')
      lxLines.push(`${timeTag}${lx}`)
    }
  })

  return {
    lyric: lrcLines.join('\n'),
    lxlyric: lxLines.join('\n'),
  }
}

const getTrackData = trackId => {
  const seoUrl = buildUrl(SEO_BASE, { track_id: trackId, device_platform: 'web' })
  const v2Url = buildUrl(`${API_BASE}/pc/track_v2`, {
    ...commonParams(),
    track_id: trackId,
    media_type: 'track',
  })
  const requestObj = httpFetch(seoUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36' },
  })
  return requestObj.promise.then(({ statusCode, body }) => {
    if (statusCode === 200 && body?.status_code === 0) {
      const seo = body.seo_track || {}
      return {
        content: seo.lyric?.content || body.lyric?.content || '',
        track: seo.track || body.track || body.track_info,
      }
    }
    // SEO 不可用时回退 PC track_v2（同样无需签名）
    const fallback = httpFetch(v2Url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36' } })
    return fallback.promise.then(resp => ({
      content: resp.body?.lyric?.content || '',
      track: resp.body?.track || resp.body?.track_info,
    }))
  })
}

export default {
  getLyric(songInfo) {
    const trackId = songInfo.track_id || songInfo.songmid
    if (!trackId) return { promise: Promise.reject(new Error('获取歌词失败')), cancelHttp() {} }
    return {
      promise: getTrackData(trackId).then(({ content }) => {
        const parsed = parseLyric(content)
        return { lyric: parsed.lyric, lxlyric: parsed.lxlyric, tlyric: '' }
      }).catch(() => ({ lyric: '', lxlyric: '', tlyric: '' })),
      cancelHttp() {},
    }
  },
}
