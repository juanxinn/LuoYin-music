import { httpFetch } from '../../request'
import { formatPlayTime, sizeFormate } from '../../index'

const getSinger = (singers) => {
  if (!Array.isArray(singers)) return ''
  return singers.map(singer => singer.name).filter(Boolean).join('、')
}

const formatDetail = (item) => {
  if (!item?.file?.media_mid) return null
  const file = item.file
  const types = []
  const _types = {}
  for (const [field, type] of [['size_128mp3', '128k'], ['size_320mp3', '320k'], ['size_flac', 'flac'], ['size_hires', 'flac24bit']]) {
    const rawSize = Number(file?.[field])
    if (!Number.isFinite(rawSize) || rawSize <= 0) continue
    const size = sizeFormate(rawSize)
    types.push({ type, size })
    _types[type] = { size }
  }
  let albumId = ''
  let albumName = ''
  if (item.album) {
    albumName = item.album.name
    albumId = item.album.mid
  }
  return {
    singer: getSinger(item.singer),
    name: item.title,
    albumName,
    albumId,
    source: 'tx',
    interval: formatPlayTime(item.interval),
    songId: item.id,
    albumMid: item.album?.mid ?? '',
    strMediaMid: item.file.media_mid,
    songmid: item.mid,
    img: (albumId === '' || albumId === '空')
      ? item.singer?.length ? `https://y.gtimg.cn/music/photo_new/T001R500x500M000${item.singer[0].mid}.jpg` : ''
      : `https://y.gtimg.cn/music/photo_new/T002R500x500M000${albumId}.jpg`,
    types,
    _types,
    typeUrl: {},
  }
}

const fetchDetails = async(songmids) => {
  const calls = Object.fromEntries(songmids.map((mid, index) => [
    `detail_${index}`,
    {
      module: 'music.pf_song_detail_svr',
      method: 'get_song_detail_yqq',
      param: { song_type: 0, song_mid: mid },
    },
  ]))
  const { body } = await httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
    method: 'post',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; MSIE 9.0; Windows NT 6.1; WOW64; Trident/5.0)',
    },
    body: { comm: { ct: '19', cv: '1859', uin: '0' }, ...calls },
  }).promise
  if (body?.code != 0) throw new Error('获取歌曲信息失败')
  return songmids.map((_, index) => {
    const node = body[`detail_${index}`]
    if (node?.code != 0) return null
    return formatDetail(node?.data?.track_info)
  })
}

/**
 * 批量获取 QQ 歌曲详情：一次 musicu.fcg 请求最多打包 10 首，避免 30 个并发单曲请求触发限频。
 * 某一批整体失败时降级为逐首请求，保证单批故障不会把整屏数据清空。
 */
export const getMusicInfos = async(songmids, batchSize = 10) => {
  const ids = Array.isArray(songmids) ? songmids.filter(Boolean).map(String) : []
  const result = []
  for (let index = 0; index < ids.length; index += batchSize) {
    const batch = ids.slice(index, index + batchSize)
    let details
    try {
      details = await fetchDetails(batch)
    } catch {
      details = await Promise.all(batch.map(async mid => {
        try { return (await fetchDetails([mid]))[0] } catch { return null }
      }))
    }
    result.push(...details.filter(Boolean))
  }
  return result
}

export default async(songmid) => {
  const list = await getMusicInfos([songmid], 1)
  return list[0] ?? null
}
