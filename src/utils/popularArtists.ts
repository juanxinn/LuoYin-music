export interface PopularArtist { id: string, name: string, picture: string, source?: 'tx' | 'wy' }
export const createPopularArtistsLoader = (request: () => Promise<unknown>) => {
  let cache: { artists: PopularArtist[], expires: number } | undefined
  let pending: Promise<PopularArtist[]> | undefined
  return async() => {
    if (cache && cache.expires > Date.now()) return cache.artists
    pending ??= request().then(value => {
      const body = value as { code?: number, artists?: Array<{ id?: unknown, name?: unknown, picUrl?: unknown, source?: unknown }> }
      if (body?.code != 200 || !Array.isArray(body.artists)) throw new Error('artists_unavailable')
      const artists = body.artists.filter(item => /^[A-Za-z0-9]{1,64}$/.test(String(item.id)) && typeof item.name == 'string' && item.name.trim()).slice(0, 12).map(item => {
        const picture = String(item.picUrl ?? '').replace(/^http:/, 'https:')
        return {
          id: String(item.id),
          name: String(item.name),
          source: item.source === 'tx' ? 'tx' as const : 'wy' as const,
          picture: /^https:\/\/(?:[\w.-]+\.)?(?:music\.126\.net|y\.qq\.com|y\.gtimg\.cn)\//i.test(picture) ? picture : '',
        }
      })
      if (!artists.length) throw new Error('artists_unavailable')
      cache = { artists, expires: Date.now() + 600_000 }
      return artists
    }).finally(() => { pending = undefined })
    return pending
  }
}
