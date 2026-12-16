import { httpFetch } from '../../request'
import { formatPlayTime, sizeFormate } from '../../index'
import { formatSingerName } from '../utils'

// 汽水音乐（字节 Luna）Web 端公共参数。Web/SEO 接口无需 x-helios / x-medusa 签名，
// 整曲 App 端取流依赖官方原生签名组件，离线不可复刻，本源按公开试听能力接入。
export const API_BASE = 'https://api.qishui.com/luna'
export const SEO_BASE = 'https://beta-luna.douyin.com/luna/h5/seo_track'
export const IMAGE_BASE = 'https://p3-luna.douyinpic.com/img'

export const PC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'
export const ANDROID_UA = 'com.luna.music/100198030 (Linux; U; Android 15; zh_CN_#Hans; ABR-AL80; Build/V417IR;tt-ok/3.12.13.19)'

export const DEFAULT_HEADERS = {
  'User-Agent': PC_UA,
  Accept: 'application/json',
}

export const commonParams = () => ({
  aid: '386088',
  device_platform: 'web',
  channel: 'pc_web',
})

export const androidParams = () => ({
  aid: '8478',
  app_name: 'luna',
  device_platform: 'android',
  os: 'android',
  version_code: '100198030',
  version_name: '19.8.0',
  device_brand: 'HUAWEI',
  device_type: 'ABR-AL80',
  device_model: 'ABR-AL80',
  os_api: '35',
  os_version: '15',
  resolution: '1080*1920',
  dpi: '480',
  language: 'zh',
  ac: 'wifi',
  ssmix: 'a',
  package: 'com.luna.music',
  tz_name: 'Asia/Shanghai',
  tz_offset: '28800',
  sim_region: 'cn',
  _rticket: String(Date.now()),
})

export const buildUrl = (base, params) => {
  const query = Object.keys(params)
    .filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&')
  return query ? `${base}?${query}` : base
}

export const newSearchId = () => {
  const hex = 'abcdef0123456789'
  const seg = n => Array.from({ length: n }, () => hex[Math.floor(Math.random() * 16)]).join('')
  return `${seg(8)}-${seg(4)}-4${seg(3)}-a${seg(3)}-${seg(12)}`
}

/**
 * 请求并解析 JSON，status_code !== 0 视为失败。
 * @returns {Promise<object>} 响应体
 */
export const request = (url, options = {}, retryNum = 0) => {
  const requestObj = httpFetch(url, {
    ...options,
    headers: { ...DEFAULT_HEADERS, ...(options.headers || {}) },
  })
  return requestObj.promise.then(({ statusCode, body }) => {
    if (statusCode !== 200 || !body || typeof body !== 'object') {
      if (retryNum < 1) return request(url, options, retryNum + 1)
      throw new Error('汽水音乐请求失败')
    }
    if (body.status_code !== undefined && body.status_code !== 0) {
      throw new Error(body.status_info?.status_msg || '汽水音乐接口错误')
    }
    return body
  })
}

/**
 * 构造封面 URL。响应里的 url_cover 提供 urls（模板域名）、uri、template_prefix。
 */
export const buildImageUrl = (cover, suffix = '~c5_375x375.jpg') => {
  if (!cover) return ''
  const urls = cover.urls || []
  const domain = String(urls[0] || '').trim()
  const uri = String(cover.uri || '').trim()
  const prefix = String(cover.template_prefix || '').trim()
  if (uri && prefix) return `${IMAGE_BASE}/${uri}~${prefix}-resize:960:960.png`
  if (!domain) return ''
  let url = domain
  if (uri && !url.includes(uri)) url += uri
  if (suffix && !url.includes('~')) url += suffix
  return url
}

export const formatDuration = ms => {
  const dur = Number(ms || 0)
  if (!dur) return null
  return formatPlayTime(dur > 10000 ? Math.round(dur / 1000) : dur)
}

export const trackSize = track => {
  let size = 0
  const rates = track.bit_rates || []
  rates.forEach(rate => { if ((rate.size || 0) > size) size = rate.size })
  const infos = track.audio_info?.play_info_list || []
  infos.forEach(info => { if ((info.size || 0) > size) size = info.size })
  return size
}

/**
 * 汽水曲目 -> 项目统一歌曲结构（旧版 musicInfo 格式，toOldMusicInfo/toNewMusicInfo 兼容）。
 */
export const filterTrack = track => {
  if (!track?.id) return null
  const size = trackSize(track)
  const types = []
  const _types = {}
  if (size) {
    types.push({ type: '128k', size: sizeFormate(size) })
    _types['128k'] = { size: sizeFormate(size) }
  }
  return {
    singer: formatSingerName(track.artists, 'name', '、'),
    name: track.name,
    albumName: track.album?.name || '',
    albumId: track.album?.id || '',
    songmid: String(track.id),
    source: 'qs',
    interval: formatDuration(track.duration),
    img: buildImageUrl(track.album?.url_cover),
    lrc: null,
    otherSource: null,
    types,
    _types,
    typeUrl: {},
  }
}

/**
 * 从 media_resources / result_groups.data 两种响应结构中提取曲目。
 */
export const pickTracks = body => {
  const list = []
  const ids = new Set()
  const add = track => {
    if (!track?.id || ids.has(String(track.id))) return
    ids.add(String(track.id))
    list.push(track)
  }
  ;(body.media_resources || []).forEach(item => {
    if (item.type !== 'track') return
    add(item.entity?.track_wrapper?.track)
  })
  ;(body.result_groups || []).forEach(group => {
    ;(group.data || []).forEach(item => add(item.entity?.track))
  })
  if (body.track?.id) add(body.track)
  if (body.track_info?.id) add(body.track_info)
  return list
}
