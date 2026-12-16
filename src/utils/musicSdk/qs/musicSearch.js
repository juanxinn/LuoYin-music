import {
  ANDROID_UA,
  API_BASE,
  androidParams,
  buildUrl,
  commonParams,
  filterTrack,
  newSearchId,
  pickTracks,
  request,
} from './util'

const SOURCE = 'qs'

const searchUrl = (keyword, page, limit, searchId) => buildUrl(`${API_BASE}/pc/search/track`, {
  ...commonParams(),
  q: keyword,
  cursor: (page - 1) * limit,
  count: limit,
  search_id: searchId,
  search_method: 'input',
})

const androidSearchUrl = (keyword, page, limit) => buildUrl(`${API_BASE}/search/track`, {
  ...androidParams(),
  q: keyword,
  cursor: (page - 1) * limit,
  count: limit,
})

export default {
  limit: 20,
  total: 0,
  page: 0,
  allPage: 1,

  search(str, page = 1, limit, retryNum = 0) {
    if (retryNum > 2) return Promise.reject(new Error('try max num'))
    if (limit == null) limit = this.limit

    const searchBody = body => {
      const tracks = pickTracks(body)
      const list = tracks.map(filterTrack).filter(Boolean)
      this.total = list.length
      this.page = page
      this.allPage = Math.max(1, Math.ceil(this.total / limit))
      return {
        list,
        allPage: this.allPage,
        limit,
        total: this.total,
        source: 'qs',
      }
    }

    const webSearch = () => request(
      searchUrl(str, page, limit, newSearchId()),
      { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36' } },
    ).then(searchBody)

    const androidSearch = () => request(
      androidSearchUrl(str, page, limit),
      { headers: { 'User-Agent': ANDROID_UA } },
    ).then(searchBody)

    return webSearch().catch(() => androidSearch()).catch(err => {
      if (retryNum < 1) return this.search(str, page, limit, retryNum + 1)
      throw err
    })
  },
}

export { SOURCE }
