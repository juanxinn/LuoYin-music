const timeFieldExp = /^(?:\[[\d:.]+\])+/g
const timeExp = /\d{1,3}(:\d{1,3}){0,2}(?:\.\d{1,3})/g

const t_rxp_1 = /^0+(\d+)/
const t_rxp_2 = /:0+(\d+)/g
const t_rxp_3 = /\.0+(\d+)/
const formatTimeLabel = (label: string) => {
  return label.replace(t_rxp_1, '$1')
    .replace(t_rxp_2, ':$1')
    .replace(t_rxp_3, '.$1')
}

const filterExtendedLyricLabel = (lrcTimeLabels: Set<string>, extendedLyric: string) => {
  const extendedLines = extendedLyric.split(/\r\n|\n|\r/)
  const lines: string[] = []
  for (let i = 0; i < extendedLines.length; i++) {
    let line = extendedLines[i].trim()
    let result = timeFieldExp.exec(line)
    if (!result) continue

    const timeField = result[0]
    const text = line.replace(timeFieldExp, '').trim()
    if (!text) continue
    let times = timeField.match(timeExp)
    if (times == null) continue

    const newTimes = times.filter(time => {
      const timeStr = formatTimeLabel(time)
      return lrcTimeLabels.has(timeStr)
    })
    if (newTimes.length != times.length) {
      if (!newTimes.length) continue
      line = `[${newTimes.join('][')}]${text}`
    }
    lines.push(line)
  }

  return lines.join('\n')
}

const parseLrcTimeLabel = (lrc: string) => {
  const lines = lrc.split(/\r\n|\n|\r/)
  const linesSet = new Set<string>()
  const length = lines.length
  for (let i = 0; i < length; i++) {
    const line = lines[i].trim()
    let result = timeFieldExp.exec(line)
    if (result) {
      const timeField = result[0]
      const text = line.replace(timeFieldExp, '').trim()
      if (text) {
        const times = timeField.match(timeExp)
        if (times == null) continue
        for (let time of times) {
          linesSet.add(formatTimeLabel(time))
        }
      }
    }
  }

  return linesSet
}

const numericWordTagExp = /<(\d{1,6}),(\d{1,6})>/g
const absoluteWordTagExp = /<(\d{1,3}):(\d{1,3})(?:[.:](\d{1,3}))?>/g
const numericWordTagDetect = /<\d{1,6},\d{1,6}>/
const absoluteWordTagDetect = /<\d{1,3}:\d{1,3}(?:[.:]\d{1,3})?>/
const lineTimeTagExp = /^\s*\[(\d{1,3}):(\d{1,3})(?:[.:](\d{1,3}))?\]/

const fractionToMs = (fraction?: string) => {
  if (!fraction) return 0
  const value = Number(fraction)
  if (!Number.isFinite(value)) return 0
  return value * 10 ** (3 - fraction.length)
}

const timeLabelToMs = (minute: string, second: string, fraction?: string) => {
  return Number(minute) * 60000 + Number(second) * 1000 + fractionToMs(fraction)
}

/** 去掉逐字时间标签，只保留可显示的歌词文本。 */
export const stripInlineLyricTimeTags = (text: string) => {
  return text.replace(numericWordTagExp, '').replace(absoluteWordTagExp, '')
}

/**
 * 本地文件里常见“增强 LRC”：行首仍是标准 LRC 时间戳，但每行文字里夹着
 * `<起止毫秒>` 或 `<分:秒.百分秒>` 的逐字时间标签。在线歌词会把它们拆到
 * lxlyric，本地歌词以前整段塞进 lyric，播放时就会把时间轴一起显示出来。
 */
export const normalizeLocalLyric = (lyric: string): { lyric: string, lxlyric?: string } => {
  if (!numericWordTagDetect.test(lyric) && !absoluteWordTagDetect.test(lyric)) return { lyric }

  let changed = false
  const enhancedLines: string[] = []
  const plainLines: string[] = []

  for (const line of lyric.split(/\r\n|\n|\r/)) {
    const lineMatch = lineTimeTagExp.exec(line)
    const lineStart = lineMatch ? timeLabelToMs(lineMatch[1], lineMatch[2], lineMatch[3]) : 0
    const tags: Array<{ start: number, end: number, time: number }> = []
    absoluteWordTagExp.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = absoluteWordTagExp.exec(line))) {
      tags.push({
        start: match.index,
        end: match.index + match[0].length,
        time: timeLabelToMs(match[1], match[2], match[3]),
      })
    }

    if (!tags.length) {
      enhancedLines.push(line)
      plainLines.push(line)
      continue
    }

    changed = true
    let enhanced = ''
    let plain = ''
    let cursor = 0
    tags.forEach((tag, index) => {
      const next = tags[index + 1]
      const start = Math.max(0, tag.time - lineStart)
      const duration = next ? Math.max(1, Math.min(next.time - tag.time, 60000)) : 1000
      enhanced += line.slice(cursor, tag.start) + `<${start},${duration}>`
      plain += line.slice(cursor, tag.start)
      cursor = tag.end
    })
    enhanced += line.slice(cursor)
    plain += line.slice(cursor)
    enhancedLines.push(enhanced)
    plainLines.push(plain)
  }

  const enhanced = enhancedLines.join('\n')
  const plain = plainLines.join('\n')
  if (numericWordTagDetect.test(enhanced)) {
    return { lyric: stripInlineLyricTimeTags(plain), lxlyric: enhanced.trim() }
  }
  if (changed) return { lyric: plain, lxlyric: enhanced.trim() }
  return { lyric: stripInlineLyricTimeTags(lyric), lxlyric: lyric.trim() }
}

const buildAwlyric = (lrcData: LX.Music.LyricInfo) => {
  let lrc: string[] = []
  if (lrcData.lyric) {
    lrc.push(`lrc:${Buffer.from(lrcData.lyric.trim(), 'utf-8').toString('base64')}`)
  }
  if (lrcData.tlyric) {
    lrc.push(`tlrc:${Buffer.from(lrcData.tlyric.trim(), 'utf-8').toString('base64')}`)
  }
  if (lrcData.rlyric) {
    lrc.push(`rlrc:${Buffer.from(lrcData.rlyric.trim(), 'utf-8').toString('base64')}`)
  }
  if (lrcData.lxlyric) {
    lrc.push(`awlrc:${Buffer.from(lrcData.lxlyric.trim(), 'utf-8').toString('base64')}`)
  }
  return lrc.length ? `[awlrc:${lrc.join(',')}]` : ''
}

export const buildLyrics = (lrcData: LX.Music.LyricInfo, downloadAwlrc: boolean, downloadTlrc: boolean, downloadRlrc: boolean) => {
  if (!lrcData.tlyric && !lrcData.rlyric && !lrcData.lxlyric) return lrcData.lyric

  const lrcTimeLabels = parseLrcTimeLabel(lrcData.lyric)

  let lrc = lrcData.lyric
  if (downloadTlrc && lrcData.tlyric) {
    lrc = lrc.trim() + `\n\n${filterExtendedLyricLabel(lrcTimeLabels, lrcData.tlyric)}\n`
  }
  if (downloadRlrc && lrcData.rlyric) {
    lrc = lrc.trim() + `\n\n${filterExtendedLyricLabel(lrcTimeLabels, lrcData.rlyric)}\n`
  }
  if (downloadAwlrc) {
    const awlrc = buildAwlyric(lrcData)
    if (awlrc) lrc = lrc.trim() + `\n\n${awlrc}\n`
  }
  return lrc
}
