import { httpFetch } from '../../request'
import { API_BASE, SEO_BASE, buildUrl, commonParams, buildImageUrl } from './util'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'

export default {
  async getPic(songInfo) {
    // 搜索/榜单结果已带 img，直接使用，避免额外请求
    if (songInfo.img) return songInfo.img

    const trackId = songInfo.track_id || songInfo.songmid
    if (!trackId) throw new Error('图片获取失败')

    const seoUrl = buildUrl(SEO_BASE, { track_id: trackId, device_platform: 'web' })
    const { body } = await httpFetch(seoUrl, { headers: { 'User-Agent': UA } }).promise
    const track = body?.seo_track?.track || body?.track || body?.track_info
    const img = buildImageUrl(track?.album?.url_cover)
    if (!img) throw new Error('图片获取失败')
    return img
  },
}

export { API_BASE, commonParams }
