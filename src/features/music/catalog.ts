import { artistHref } from '../artist/route.ts'
import type { EntityId, Track } from '../../types/domain.ts'

export const albumHref = (id: EntityId) => `/albums/${encodeURIComponent(id)}`
export function trackHref(track: Track, albumId = track.album_id ?? track.album?.id, artistId?: EntityId) {
    if (!String(track.id).trim()) return undefined
    const params = new URLSearchParams({ track: String(track.id) })
    if (albumId != null && String(albumId).trim()) return albumHref(albumId) + '?' + params
    if (artistId != null && String(artistId).trim()) return artistHref(artistId) + '?' + params
    for (const artist of [...(track.artists ?? []), track.artist]) {
        if (typeof artist === 'object' && artist?.id != null && String(artist.id).trim())
            return artistHref(artist.id) + '?' + params
    }
    return undefined
}

export const playlistHref = (id: string) => `/playlists/${encodeURIComponent(id)}`
export const albumArtistHref = (id: EntityId, artistId: EntityId) =>
    `${albumHref(id)}?${new URLSearchParams({ artist: String(artistId) })}`

export function trackCount(count: number) {
    const form = new Intl.PluralRules('ru').select(count)
    return `${count} ${form === 'one' ? 'трек' : form === 'few' ? 'трека' : 'треков'}`
}
