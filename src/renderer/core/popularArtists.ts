import { httpFetch } from '@renderer/utils/request'
import { createPopularArtistsLoader } from '@common/utils/popularArtists'

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const buildUrl = (payload: unknown) => 'https://u.y.qq.com/cgi-bin/musicu.fcg?loginUin=0&hostUin=0&format=json&inCharset=utf-8&outCharset=utf-8&notice=0&platform=yqq.json&needNewCode=0' +
  `&data=${encodeURIComponent(JSON.stringify(payload))}`

const singerCover = (item: any) => {
  const pic = typeof item?.singer_pic === 'string' ? item.singer_pic.trim() : ''
  if (pic) return pic.replace(/^http:\/\//, 'https://')
  const mid = item?.singer_mid || ''
  return mid ? `https://y.qq.com/music/photo_new/T001R300x300M000${mid}.jpg` : ''
}

/**
 * 热门歌手：QQ 音乐歌手榜（music.musichallSinger.SingerList 的 hotlist），匿名可用。
 * 返回结构沿用加载器约定的 { code, artists } 形态，复用既有骨架与缓存逻辑。
 */
export const getPopularArtists = createPopularArtistsLoader(async() => {
  const request = httpFetch(buildUrl({
    comm: { uin: 0, ct: 20, cv: 1859 },
    singer: {
      module: 'music.musichallSinger.SingerList',
      method: 'GetSingerList',
      param: { hastag: 0, area: -100, sex: -100, genre: -100 },
    },
  }), {
    timeout: 12000,
    headers: { 'User-Agent': BROWSER_UA, Referer: 'https://y.qq.com/' },
  }) as unknown as { promise: Promise<{ statusCode: number, body: any }> }

  const response = await request.promise
  if (response.statusCode != 200) throw new Error('artists_unavailable')
  const body = typeof response.body == 'string' ? JSON.parse(response.body) : response.body
  if (body?.code !== 0) throw new Error('artists_unavailable')
  const hotlist = body?.singer?.data?.hotlist
  if (!Array.isArray(hotlist)) throw new Error('artists_unavailable')

  return {
    code: 200,
    artists: hotlist.map(item => ({
      id: item?.singer_mid ?? '',
      name: item?.singer_name ?? '',
      picUrl: singerCover(item),
      source: 'tx',
    })),
  }
})
