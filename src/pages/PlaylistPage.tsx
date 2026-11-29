import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { createElement } from '@navse200/my-react'
import { CatalogEmpty } from '../components/music/CatalogEmpty.tsx'
import type { Playlist } from '../features/music/playlists.ts'
import type { CatalogStatus, EntityId, Track } from '../types/domain.ts'
import { TrackCollectionPage } from './TrackCollectionPage.tsx'

interface Props {
    playlist: Playlist | null
    status: CatalogStatus
    error: string
    notice: string
    loginHref?: string
    activeTrack?: Track
    onPlay: (track: Track, tracks: Track[]) => void
    onRetry: () => void
    onAdd: (playlist: Playlist) => void
    onEdit: (playlist: Playlist) => void
    onDelete: (playlist: Playlist) => void
    onRemoveTrack: (playlistId: string, trackId: EntityId) => Promise<void>
}

export function PlaylistPage({
    playlist,
    status,
    error,
    notice,
    loginHref,
    activeTrack,
    onPlay,
    onRetry,
    onAdd,
    onEdit,
    onDelete,
    onRemoveTrack,
}: Props) {
    if (loginHref) {
        return (
            <CatalogEmpty title="Войдите, чтобы открыть плейлист">
                <a className="catalog-button" href={loginHref} data-link>
                    Войти
                </a>
            </CatalogEmpty>
        )
    }
    if (playlist) {
        return (
            <TrackCollectionPage
                title={playlist.name}
                kind="playlist"
                cover={playlist.cover}
                description={playlist.description}
                tracks={playlist.tracks}
                notice={notice}
                activeTrack={activeTrack}
                onPlay={onPlay}
                onAdd={() => onAdd(playlist)}
                onEdit={() => onEdit(playlist)}
                onDelete={() => onDelete(playlist)}
                onRemove={track => onRemoveTrack(playlist.id, track.id)}
            />
        )
    }
    if (status === 'loading') return <LoadingSkeleton label="Загружаем плейлист" />
    return (
        <CatalogEmpty title={status === 'error' ? error : 'Плейлист не найден'}>
            {status === 'error' && (
                <button className="catalog-button" type="button" onClick={onRetry}>
                    Попробовать ещё раз
                </button>
            )}
            <a className="catalog-button" href="/library" data-link>
                В медиатеку
            </a>
        </CatalogEmpty>
    )
}
