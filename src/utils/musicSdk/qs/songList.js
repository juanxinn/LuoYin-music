import { formatPlayCount } from '../../index'
import {
  API_BASE,
  buildImageUrl,
  buildUrl,
  commonParams,
  filterTrack,
  newSearchId,
  pickTracks,
  request,
} from './util'

const detailUrl = (id, page) => buildUrl(`${API_BASE}/pc/playlist/detail`, {
  ...commonParams(),
  playlist_id: id,
  cursor: (page - 1) * 30,
  cnt: 30,
})

const searchUrl = (keyword, page, limit) => buildUrl(`${API_BASE}/pc/search/playlist`, {
  ...commonParams(),
  q: keyword,
  cursor: (page - 1) * limit,
  count: limit,
  search_id: newSearchId(),
  search_method: 'input',
})

const filterPlaylist = item => {
  const pl = item?.playlist || item
  if (!pl?.id) return null
  return {
    id: String(pl.id),
    author: pl.owner?.nickname || '',
    name: pl.title || pl.public_title || '',
    img: buildImageUrl(pl.url_cover, '~c5_300x300.jpg'),
    desc: pl.desc || '',
    total: pl.count_tracks || 0,
    play_count: formatPlayCount(pl.play_count || 0),
    source: 'qs',
  }
}

export default {
  limit_list: 30,
  limit_song: 30,
  successCode: 0,
  sortList: [{ name: '推荐', id: 'recommend', tid: 'recommend' }],
  cachedDetailInfo: {},

  getTags() {
    // 汽水公开接口无分类标签目录，返回空分组避免歌单页报错
    return Promise.resolve({ hotTag: [], tags: [], source: 'qs' })
  },

  getList(sortId, tagId, page, retryNum = 0) {
    if (retryNum > 2) return Promise.reject(new Error('try max num'))
    // 推荐歌单走发现页混合流
    const url = buildUrl(`${API_BASE}/pc/discover/mix`, {
      ...commonParams(),
      cursor: page - 1,
      count: this.limit_list,
    })
    return request(url).then(body => {
      const resources = body.resources || body.inner_block || []
      const list = []
      const ids = new Set()
      const collect = resource => {
        const pl = resource.entity?.playlist || resource.playlist
        const item = filterPlaylist(pl)
        if (item && !ids.has(item.id)) { ids.add(item.id); list.push(item) }
      }
      resources.forEach(resource => {
        if (Array.isArray(resource.inner_block)) resource.inner_block.forEach(collect)
        else collect(resource)
      })
      if (!list.length && retryNum < 2) return this.getList(sortId, tagId, page, retryNum + 1)
      return { list, total: 99999, page, limit: this.limit_list, source: 'qs' }
    })
  },

  getListDetailList(id, page, retryNum = 0) {
    if (retryNum > 2) return Promise.reject(new Error('try max num'))
    return request(detailUrl(id, page)).then(body => {
      const tracks = pickTracks(body)
      if (!tracks.length && retryNum < 2) return this.getListDetailList(id, page, retryNum + 1)
      return {
        list: tracks.map(filterTrack).filter(Boolean),
        page,
        limit: this.limit_song,
        total: body.playlist?.count_tracks || tracks.length,
        source: 'qs',
      }
    })
  },

  getListDetailInfo(id, retryNum = 0) {
    if (retryNum > 2) return Promise.resolve({})
    if (this.cachedDetailInfo[id]) return Promise.resolve(this.cachedDetailInfo[id])
    return request(detailUrl(id, 1)).then(body => {
      const pl = body.playlist || {}
      const info = this.cachedDetailInfo[id] = {
        name: pl.title || '',
        img: buildImageUrl(pl.url_cover, '~c5_300x300.jpg'),
        desc: pl.desc || '',
        author: pl.owner?.nickname || '',
        play_count: formatPlayCount(pl.play_count || 0),
      }
      return info
    }).catch(() => ({}))
  },

  getListDetail(id, page) {
    return Promise.all([
      this.getListDetailList(id, page),
      this.getListDetailInfo(id),
    ]).then(([listData, info]) => {
      listData.info = info
      return listData
    })
  },

  search(text, page = 1, limit = 30) {
    return request(searchUrl(text, page, limit)).then(body => {
      const groups = body.result_groups || []
      const list = []
      const ids = new Set()
      groups.forEach(group => {
        (group.data || []).forEach(item => {
          const pl = filterPlaylist(item.entity?.playlist)
          if (pl && !ids.has(pl.id)) { ids.add(pl.id); list.push(pl) }
        })
      })
      return { list, limit, total: list.length, page, source: 'qs' }
    })
  },

  getDetailPageUrl(id) {
    return `https://www.qishui.com/playlist/${id}`
  },
}
