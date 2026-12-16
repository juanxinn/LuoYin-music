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
