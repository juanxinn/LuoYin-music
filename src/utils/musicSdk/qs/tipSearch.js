import { httpFetch } from '../../request'
import { buildUrl, commonParams } from './util'

const API_BASE = 'https://api.qishui.com/luna'

export default {
  requestObj: null,

  cancelTipSearch() {
    if (this.requestObj && this.requestObj.cancelHttp) this.requestObj.cancelHttp()
  },

  search(str) {
    this.cancelTipSearch()
    if (!str?.trim()) return Promise.resolve([])
    const url = buildUrl(`${API_BASE}/pc/search/suggest`, {
      ...commonParams(),
      q: str.trim(),
    })
    this.requestObj = httpFetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36' },
    })
    return this.requestObj.promise.then(({ statusCode, body }) => {
      if (statusCode !== 200 || body?.status_code !== 0) return []
      const raw = body.suggestions || body.data || []
      return raw.map(item => typeof item === 'string' ? item : (item.word || item.keyword || '')).filter(Boolean)
    }).catch(() => [])
  },
}
