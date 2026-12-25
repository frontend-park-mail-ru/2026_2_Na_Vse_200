import { PlaylistShare } from '../components/music/PlaylistShare.tsx'
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { createElement } from '@navse200/my-react'
import { CatalogEmpty } from '../components/music/CatalogEmpty.tsx'
import type { Playlist } from '../features/music/playlists.ts'
import type { createPlaylistActions } from '../app/playlistActions.tsx'
import type { CatalogStatus, Track, TrackActions } from '../types/domain.ts'
import { TrackCollectionPage } from './TrackCollectionPage.tsx'

interface Props {
    trackActions: TrackActions
    playlist: Playlist | null
    status: CatalogStatus
    error: string
    publicPath?: string
    notice?: string
    loginHref?: string
    linkedTrackId?: Track['id']
    revealLinkedTrack?: boolean
    activeTrack?: Track
    onPlay: (track: Track, tracks: Track[]) => void
    onRetry: () => void
    actions?: ReturnType<typeof createPlaylistActions>
}

export function PlaylistPage({
    playlist,
    status,
    error,
    publicPath,
    notice,
    loginHref,
    linkedTrackId,
    revealLinkedTrack,
    activeTrack,
    trackActions,
    onPlay,
    onRetry,
    actions,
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
                linkedTrackId={linkedTrackId}
                revealLinkedTrack={revealLinkedTrack}
                activeTrack={activeTrack}
                trackActions={trackActions}
                onPlay={onPlay}
                count={playlist.trackCount}
                shareControls={
                    <PlaylistShare
                        shareActive={playlist.isShared}
                        key={playlist.id}
                        id={playlist.id}
                        publicPath={publicPath}
                        changeShare={actions?.changeShare}
                    />
                }
                onAdd={actions && (() => actions.addTracks(playlist))}
                onEdit={actions && (() => actions.edit(playlist))}
                onDelete={actions && (() => actions.remove(playlist))}
                onRemove={actions && (track => actions.removeTrack(playlist.id, track.id))}
            />
        )
    }
    if (status === 'loading') return <LoadingSkeleton label="Загружаем плейлист" />
    if (!actions && status === 'ready')
        return (
            <CatalogEmpty
                title="Плейлист недоступен."
                description="Возможно, владелец удалил его или ограничил доступ по ссылке."
            >
                <a className="catalog-button" href="/" data-link>
                    На главную
                </a>
            </CatalogEmpty>
        )
    return (
        <CatalogEmpty title={status === 'error' ? error : 'Плейлист не найден'}>
            {status === 'error' && (
                <button className="catalog-button" type="button" onClick={onRetry}>
                    Попробовать ещё раз
                </button>
            )}
            <a className="catalog-button" href={actions ? '/library' : '/'} data-link>
                {actions ? 'В медиатеку' : 'На главную'}
            </a>
        </CatalogEmpty>
    )
}
