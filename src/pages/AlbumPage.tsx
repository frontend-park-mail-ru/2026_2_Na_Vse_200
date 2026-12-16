import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { createElement, useState } from '@navse200/my-react'
import { CatalogEmpty } from '../components/music/CatalogEmpty.tsx'
import { albumHref } from '../features/music/catalog.ts'
import type { AlbumDetail } from '../features/music/api.ts'
import type { CatalogStatus, Track } from '../types/domain.ts'
import { TrackCollectionPage } from './TrackCollectionPage.tsx'

interface Props {
    trackId?: string
    album: AlbumDetail | null
    status: CatalogStatus
    error: string
    activeTrack?: Track
    onPlay: (track: Track, tracks: Track[]) => void
    onRetry: () => void
}

export function AlbumPage({ trackId, album, status, error, activeTrack, onPlay, onRetry }: Props) {
    const [selected, setSelected] = useState(false)
    if (album) {
        const linkedTrack = album.tracks.find(track => String(track.id) === trackId)
        return (
            <TrackCollectionPage
                title={album.title ?? 'Альбом'}
                kind="album"
                albumId={album.id}
                linkedTrackId={selected ? undefined : linkedTrack?.id}
                notice={trackId && !linkedTrack ? 'Трек по ссылке не найден в этом альбоме.' : undefined}
                sharePath={albumHref(album.id)}
                tracks={album.tracks}
                cover={album.cover_url}
                artists={album.artists}
                activeTrack={activeTrack}
                onPlay={(track, tracks) => {
                    if (linkedTrack && !selected) setSelected(true)
                    onPlay(track, tracks)
                }}
            />
        )
    }
    if (status === 'loading') return <LoadingSkeleton label="Загружаем альбом" />
    return (
        <CatalogEmpty title={status === 'error' ? error : 'Альбом не найден'}>
            {status === 'error' && (
                <button className="catalog-button" type="button" onClick={onRetry}>
                    Попробовать ещё раз
                </button>
            )}
            <a className="catalog-button" href="/search" data-link>
                К поиску
            </a>
        </CatalogEmpty>
    )
}
