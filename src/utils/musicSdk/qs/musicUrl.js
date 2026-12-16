import { API_BASE, SEO_BASE, buildUrl, commonParams, request } from './util'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'

// 汽水 bit_rates.quality 到项目音质档位的映射
const qualityMap = {
  low: '128k',
  medium: '128k',
  higher: '320k',
  highest: 'flac',
  lossless: 'flac',
  hires: 'flac24bit',
}

const normalizeQuality = quality => qualityMap[String(quality || '').toLowerCase()] || '128k'

/**
 * 从 play_info_list / bit_rates / preview 中选出最优试听直链。
 * 完整整曲需 App 原生签名，公开接口仅提供 30s/60s 试听片段。
 */
const pickPlayInfo = (track, type) => {
  const candidates = []
  const infos = track?.audio_info?.play_info_list || []
  infos.forEach(info => {
    const url = info.main_play_url || info.backup_play_url
    if (!url) return
    candidates.push({
      url,
      type: normalizeQuality(info.quality || info.format),
      bitrate: Number(info.bitrate || 0),
      size: Number(info.size || 0),
    })
  })
  if (!candidates.length) return null

  const rank = { '128k': 1, '320k': 2, flac: 3, flac24bit: 4 }
  const target = rank[type || '128k'] || 1
  const exact = candidates.find(item => item.type === type)
  if (exact) return exact
  const within = candidates.filter(item => rank[item.type] <= target).sort((a, b) => rank[b.type] - rank[a.type])
  return within[0] || candidates.sort((a, b) => rank[b.type] - rank[a.type])[0]
}

const fetchTrack = trackId => {
  const v2Url = buildUrl(`${API_BASE}/pc/track_v2`, {
    ...commonParams(),
    track_id: trackId,
    media_type: 'track',
  })
  return request(v2Url, { headers: { 'User-Agent': UA } })
    .then(body => body.track || body.track_info || {})
    .catch(() => {
      const seoUrl = buildUrl(SEO_BASE, { track_id: trackId, device_platform: 'web' })
      return request(seoUrl, { headers: { 'User-Agent': UA } }).then(body => {
        const seo = body.seo_track || {}
        return seo.track || body.track || {}
      })
    })
}

export const getMusicUrl = (songInfo, type) => {
  const trackId = songInfo.track_id || songInfo.songmid
  if (!trackId) return { promise: Promise.reject(new Error('song id is missing')) }
  return {
    promise: fetchTrack(trackId).then(track => {
      const info = pickPlayInfo(track, type)
      if (!info?.url) throw new Error('当前曲目无可用试听地址')
      return { url: info.url, type: info.type }
    }),
  }
}

export { pickPlayInfo, normalizeQuality }
