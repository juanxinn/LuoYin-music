import { httpFetch } from '../../request'
import { formatPlayTime, sizeFormate } from '../../index'
import { formatSingerName } from '../utils'

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const buildComm = () => ({
  cv: 1602,
  ct: 20,
})

const buildUrl = payload => `https://u.y.qq.com/cgi-bin/musicu.fcg?loginUin=0&hostUin=0&format=json&inCharset=utf-8&outCharset=utf-8&notice=0&platform=wk_v15.json&needNewCode=0&data=${encodeURIComponent(JSON.stringify(payload))}`

const requestNewSongInfo = () => {
  const payload = {
    comm: buildComm(),
    req_0: {
      module: 'newsong.NewSongServer',
      method: 'get_new_song_info',
      param: { type: 5 },
    },
  }
  return httpFetch(buildUrl(payload), {
    timeout: 15000,
    headers: {
      'User-Agent': BROWSER_UA,
      Referer: 'https://y.qq.com/',
    },
  }).promise
}

// 新歌接口返回的字段与排行榜接口一致，这里做一次容错转换，
// 避免个别歌曲缺少 album / file 时整批解析失败。
const filterData = (rawList) => {
  if (!Array.isArray(rawList)) return []
  return rawList.map(item => {
    const album = item.album ?? {}
    const file = item.file ?? {}
    const singer = Array.isArray(item.singer) ? item.singer : []
    const types = []
    const _types = {}
    for (const [field, type] of [['size_128mp3', '128k'], ['size_320mp3', '320k'], ['size_flac', 'flac'], ['size_hires', 'flac24bit']]) {
      const rawSize = Number(file[field])
      if (!Number.isFinite(rawSize) || rawSize <= 0) continue
      const size = sizeFormate(rawSize)
      types.push({ type, size })
      _types[type] = { size }
    }
    const albumName = album.name ?? ''
    const img = (albumName === '' || albumName === '空')
      ? singer.length ? `https://y.gtimg.cn/music/photo_new/T001R500x500M000${singer[0].mid}.jpg` : ''
      : `https://y.gtimg.cn/music/photo_new/T002R500x500M000${album.mid}.jpg`
    return {
      singer: formatSingerName(singer, 'name'),
      name: item.title ?? item.name ?? '',
      albumName,
      albumId: album.mid ?? '',
      source: 'tx',
      interval: formatPlayTime(item.interval ?? 0),
      songId: item.id,
      albumMid: album.mid ?? '',
      strMediaMid: file.media_mid ?? '',
      songmid: item.mid,
      img,
      lrc: null,
      otherSource: null,
      types,
      _types,
      typeUrl: {},
    }
  }).filter(item => item.songmid)
}

export default {
  /**
   * 推荐新歌：QQ 音乐「新歌首发」接口，匿名可用，无需登录。
   */
  async getRecommendNewsong(limit = 30) {
    const { body, statusCode } = await requestNewSongInfo()
    if (statusCode !== 200) throw new Error(`HTTP错误: ${statusCode}`)
    if (body?.code !== 0) throw new Error(`API错误: code=${body?.code}`)

    const reqData = body?.req_0?.data
    const songlist = reqData?.songlist?.length ? reqData.songlist : (reqData?.songs ?? [])
    if (!songlist.length) throw new Error('返回歌曲列表为空')

    return filterData(songlist).slice(0, limit)
  },
}
