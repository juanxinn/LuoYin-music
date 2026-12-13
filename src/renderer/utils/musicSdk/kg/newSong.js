import leaderboard from './leaderboard'

// 华语新歌榜优先，接口受限时回退到 TOP500，保证入口不会整块空白
const NEW_SONG_BANGIDS = ['31308', '8888']

export default {
  /**
   * 推荐新歌：酷狗没有与另外两家等价的匿名「推荐新歌」接口，
   * 这里复用榜单能力（华语新歌榜 / TOP500），保持同一套返回结构。
   */
  async getRecommendNewsong(limit = 30) {
    for (const bangid of NEW_SONG_BANGIDS) {
      try {
        const result = await leaderboard.getList(bangid, 1)
        const list = (result?.list ?? []).slice(0, limit)
        if (list.length) return list
      } catch (error) {
        console.warn(`[kg newSong] board ${bangid} failed: ${error?.message ?? error}`)
      }
    }
    throw new Error('返回歌曲列表为空')
  },
}
