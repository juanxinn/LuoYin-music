import { httpFetch } from '../../request'
import musicDetailApi from './musicDetail'

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const getPersonalizedNewSong = () => httpFetch('https://music.163.com/api/personalized/newsong', {
  method: 'get',
  timeout: 15000,
  headers: {
    'User-Agent': BROWSER_UA,
    Referer: 'https://music.163.com/',
    origin: 'https://music.163.com',
  },
}).promise

export default {
  /**
   * 推荐新歌：网易云「推荐新音乐」接口，匿名可用。
   * 接口只返回歌曲概要，再按 id 拉取一次详情以获得完整的音质信息。
   */
  async getRecommendNewsong(limit = 30) {
    const { body, statusCode } = await getPersonalizedNewSong()
    if (statusCode !== 200) throw new Error(`获取失败（HTTP ${statusCode}）`)
    if (body?.code != null && body.code !== 200) throw new Error(body?.message || `获取失败（code ${body.code}）`)

    const ids = (Array.isArray(body?.result) ? body.result : [])
      .map(item => item?.song?.id)
      .filter(id => id != null)
      .slice(0, limit)
    if (!ids.length) throw new Error('返回歌曲列表为空')

    const { list } = await musicDetailApi.getList(ids)
    if (!list?.length) throw new Error('歌曲详情为空')
    return list
  },
}
