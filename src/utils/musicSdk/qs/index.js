import musicSearch from './musicSearch'
import songList from './songList'
import leaderboard from './leaderboard'
import lyric from './lyric'
import pic from './pic'
import hotSearch from './hotSearch'
import tipSearch from './tipSearch'
import { getMusicUrl } from './musicUrl'

const qs = {
  musicSearch,
  songList,
  leaderboard,
  hotSearch,
  tipSearch,
  getMusicUrl,
  getLyric(songInfo) {
    return lyric.getLyric(songInfo)
  },
  getPic(songInfo) {
    return pic.getPic(songInfo)
  },
  getMusicDetailPageUrl(songInfo) {
    const id = songInfo.track_id || songInfo.songmid
    return `https://www.qishui.com/track/${id}`
  },
}

export default qs
