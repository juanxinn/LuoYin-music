import { httpFetch } from '../../request'
import { API_BASE, buildUrl, commonParams } from './util'

export default {
  _requestObj: null,
  async getList(retryNum = 0) {
    if (this._requestObj) this._requestObj.cancelHttp()
    if (retryNum > 2) return { source: 'qs', list: [] }
    // 汽水无独立热搜词接口，用榜单名兜底，保证热搜区不为空
    const url = buildUrl(`${API_BASE}/pc/discover/mix`, { ...commonParams(), cursor: 0, count: 10 })
    this._requestObj = httpFetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36' } })
    const { statusCode, body } = await this._requestObj.promise
    if (statusCode !== 200 || body?.status_code !== 0) return { source: 'qs', list: [] }
    const hot = []
    const resources = body.resources || body.inner_block || []
    resources.forEach(block => {
      (block.inner_block || [block]).forEach(item => {
        const title = item.title || item.text || item.entity?.playlist?.title
        if (title && hot.length < 10 && !hot.includes(title)) hot.push(title)
      })
    })
    return { source: 'qs', list: hot }
  },
}
