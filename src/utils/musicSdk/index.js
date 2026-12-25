import { supportQuality } from './api-source'


// 内置音源已全部移除，仅保留自定义 API 源能力（见 api-source.js / api-source-info.ts）。
const sources = {
  sources: [],
}
export default {
  ...sources,
  supportQuality,
}

export const init = () => {
  const tasks = []
  for (let source of sources.sources) {
    let sm = sources[source.id]
    sm && sm.init && tasks.push(sm.init())
  }
  return Promise.all(tasks)
}

export const searchMusic = async() => []

export const findMusic = async() => []
