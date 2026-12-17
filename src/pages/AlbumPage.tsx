import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { createElement } from '@navse200/my-react'
import { CatalogEmpty } from '../components/music/CatalogEmpty.tsx'
import { albumHref } from '../features/music/catalog.ts'
import type { AlbumDetail } from '../features/music/api.ts'
import type { CatalogStatus, Track } from '../types/domain.ts'
import { TrackCollectionPage } from './TrackCollectionPage.tsx'

interface Props {
    linkedTrackId?: Track['id']
    trackId?: string
    album: AlbumDetail | null
    status: CatalogStatus
    error: string
    activeTrack?: Track
    onPlay: (track: Track, tracks: Track[]) => void
    onRetry: () => void
}

export function AlbumPage({ trackId, linkedTrackId, album, status, error, activeTrack, onPlay, onRetry }: Props) {
    if (album) {
        return (
            <TrackCollectionPage
                title={album.title ?? 'Альбом'}
                kind="album"
                albumId={album.id}
                linkedTrackId={linkedTrackId}
                notice={trackId && linkedTrackId == null ? 'Трек по ссылке не найден в этом альбоме.' : undefined}
                sharePath={albumHref(album.id)}
                tracks={album.tracks}
                cover={album.cover_url}
                artists={album.artists}
                activeTrack={activeTrack}
                onPlay={onPlay}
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
