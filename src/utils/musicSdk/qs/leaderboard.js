import { API_BASE, buildUrl, commonParams, filterTrack, pickTracks, request } from './util'

// 汽水 PC 端没有公开榜单目录接口，内置官方榜单定义（music-lib/soda 实测）
const boardList = [
  {
    id: 'qs__7036274230471712007',
    name: '热歌榜',
    bangid: '7036274230471712007',
    source: 'qs',
    desc: '汽水音乐每周热度最高的 50 首歌',
  },
  {
    id: 'qs__7060812597884869927',
    name: '新歌榜',
    bangid: '7060812597884869927',
    source: 'qs',
    desc: '近期发行热度最高的 50 首新歌',
  },
  {
    id: 'qs__7061475546400005410',
    name: '欧美榜',
    bangid: '7061475546400005410',
    source: 'qs',
    desc: '每周热度最高的 50 首外文歌曲',
  },
  {
    id: 'qs__7415959718721494311',
    name: '音乐人歌曲榜',
    bangid: '7415959718721494311',
    source: 'qs',
    desc: '抖音音乐人开放平台上传歌曲的热度排行',
  },
]

const chartUrl = (id, page) => buildUrl(`${API_BASE}/pc/charts`, {
  ...commonParams(),
  chart_id: id,
  cursor: (page - 1) * 50,
  count: 50,
})

export default {
  limit: 50,
  list: boardList,

  getBoards() {
    return Promise.resolve({ list: boardList, source: 'qs' })
  },

  getList(id, page = 1, retryNum = 0) {
    if (retryNum > 2) return Promise.reject(new Error('try max num'))
    const bangid = String(id).replace('qs__', '')
    return request(chartUrl(bangid, page)).then(body => {
      const tracks = pickTracks(body.chart ? { ...body, ...body.chart } : body)
      if (!tracks.length && retryNum < 2) return this.getList(id, page, retryNum + 1)
      const list = tracks.map(filterTrack).filter(Boolean)
      return {
        total: list.length,
        list,
        limit: this.limit,
        page,
        source: 'qs',
      }
    })
  },

  getDetailPageUrl(id) {
    const bangid = String(id).replace('qs__', '')
    return `https://www.qishui.com/chart/${bangid}`
  },
}
