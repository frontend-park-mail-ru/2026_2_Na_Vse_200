import { createElement } from '@navse200/my-react'
import { artistFeature } from '../features/artist/feature.ts'
import type { ArtistPageProps } from '../features/artist/types.ts'
import type { AlbumDetail, SearchKind } from '../features/music/api.ts'
import type { createSearch } from '../features/music/controllers.ts'
import type { createPlaylists, Playlist } from '../features/music/playlists.ts'
import { AlbumPage } from '../pages/AlbumPage.tsx'
import { AuthPage } from '../pages/AuthPage.tsx'
import { HomePage } from '../pages/HomePage.tsx'
import { LibraryPage } from '../pages/LibraryPage.tsx'
import { NotFoundPage } from '../pages/NotFoundPage.tsx'
import { PlaylistPage } from '../pages/PlaylistPage.tsx'
import { ProfilePage } from '../pages/ProfilePage.tsx'
import { MusicPortraitPage } from '../pages/MusicPortraitPage.tsx'
import type { MusicPortraitPageProps } from '../pages/MusicPortraitPage.types.ts'
import { SearchPage } from '../pages/SearchPage.tsx'
import { TrackCollectionPage } from '../pages/TrackCollectionPage.tsx'
import type { CatalogStatus, Track } from '../types/domain.ts'
import type { createAccountActions } from './accountActions.tsx'
import type { createPlaylistActions } from './playlistActions.tsx'
import type { getAppLocation } from './router.ts'
import type { SessionState } from './session.ts'
import type { appStore } from './store.ts'

interface CollectionRoute<Detail> {
    detail: Detail | null
    status: CatalogStatus
    error: string
    onRetry: () => void
}

interface Props {
    location: ReturnType<typeof getAppLocation>
    session: SessionState
    account: ReturnType<typeof createAccountActions>
    portrait: Pick<MusicPortraitPageProps, 'state' | 'onRetry'>
    offline: boolean
    catalog: ReturnType<typeof appStore.getState>
    artist: ArtistPageProps['artist']
    album: CollectionRoute<AlbumDetail>
    sharedPlaylist: CollectionRoute<Playlist>
    playlist: CollectionRoute<Playlist>
    library: ReturnType<ReturnType<typeof createPlaylists>['getState']>
    playlistActions: ReturnType<typeof createPlaylistActions>
    favorites: { tracks: Track[]; count: number; status: CatalogStatus }
    search: {
        state: ReturnType<ReturnType<typeof createSearch>['getState']>
        onChange: (query: string, tab: SearchKind) => void
        onMore: () => void
        onRetry: () => void
    }
    trackList: Pick<ArtistPageProps, 'tracksStatus' | 'tracksError' | 'onTracksRetry' | 'trackActions'> & {
        linkedTrackId?: Track['id']
        revealLinkedTrack?: boolean
        activeTrack?: Track
        onTrackSelect: (track: Track) => void
    }
    onPlay: (track: Track, tracks: Track[]) => void
    onLibraryRetry: () => void
}

export function RoutePage({
    location,
    session,
    account,
    portrait,
    offline,
    catalog,
    artist,
    album,
    sharedPlaylist,
    playlist,
    library,
    playlistActions,
    favorites,
    search,
    trackList,
    onPlay,
    onLibraryRetry,
}: Props) {
    const { route, id, url } = location
    const { user, pending } = session
    const collectionProps = {
        linkedTrackId: trackList.linkedTrackId,
        revealLinkedTrack: trackList.revealLinkedTrack,
        activeTrack: trackList.activeTrack,
        trackActions: trackList.trackActions,
        onPlay,
    }
    const playlistNotice = library.notice?.href === url.pathname ? library.notice.message : ''

    switch (route) {
        case 'home':
            return <HomePage {...catalog} {...trackList} />
        case 'artist':
            return (
                <artistFeature.Page
                    artist={artist}
                    artistId={id}
                    trackId={location.trackId}
                    {...trackList}
                    offline={offline}
                />
            )
        case 'album':
            return (
                <AlbumPage
                    trackId={location.trackId}
                    album={album.detail}
                    status={album.status}
                    error={album.error}
                    onRetry={album.onRetry}
                    {...collectionProps}
                />
            )
        case 'shared-playlist':
            return (
                <PlaylistPage
                    playlist={sharedPlaylist.detail}
                    publicPath={url.pathname}
                    status={sharedPlaylist.status}
                    error={sharedPlaylist.error}
                    onRetry={sharedPlaylist.onRetry}
                    {...collectionProps}
                />
            )
        case 'playlist':
            return (
                <PlaylistPage
                    playlist={playlist.detail}
                    status={playlist.status}
                    error={playlist.error}
                    notice={playlistNotice}
                    loginHref={user ? undefined : `/login?next=${encodeURIComponent(url.pathname)}`}
                    onRetry={playlist.onRetry}
                    actions={playlistActions}
                    {...collectionProps}
                />
            )
        case 'library':
            return (
                <LibraryPage
                    playlists={user ? library.items : []}
                    favoriteCount={favorites.count}
                    notice={playlistNotice}
                    onCreate={user ? playlistActions.create : undefined}
                    loading={Boolean(user && library.status === 'loading')}
                    error={library.error}
                    onRetry={onLibraryRetry}
                />
            )
        case 'favorites':
            return (
                <TrackCollectionPage
                    title="Избранное"
                    kind="favorites"
                    tracks={favorites.tracks}
                    count={favorites.count}
                    status={favorites.status}
                    guest={!user}
                    {...collectionProps}
                />
            )
        case 'search':
            return (
                <SearchPage
                    results={search.state.results}
                    status={search.state.status}
                    error={search.state.error}
                    loadingMore={search.state.loadingMore}
                    onMore={search.onMore}
                    onRetry={search.onRetry}
                    initialQuery={url.searchParams.get('q') ?? ''}
                    initialTab={url.searchParams.get('type')}
                    onSearchChange={search.onChange}
                    {...collectionProps}
                />
            )
        case 'music-portrait':
            return user ? (
                <MusicPortraitPage {...portrait} {...collectionProps} />
            ) : (
                <p role="status">Войдите, чтобы посмотреть статистику.</p>
            )
        case 'profile':
            return user ? (
                <fieldset className="offline-auth" disabled={offline}>
                    <ProfilePage
                        user={user}
                        onUserUpdated={account.updateUser}
                        onSessionExpired={account.expired}
                        onAccountClosed={account.closeAccount}
                        onLogout={account.confirmSignOut}
                        authAction={pending}
                    />
                </fieldset>
            ) : (
                <p role="status">Профиль не сохранён. Подключитесь к интернету и войдите.</p>
            )
        case 'verify-email':
        case 'forgot-password':
        case 'reset-password':
        case 'login':
        case 'signup':
            return (
                <fieldset className="offline-auth" disabled={offline}>
                    {route !== 'signup' ? (
                        <AuthPage
                            key={route}
                            mode="login"
                            initialStep={route === 'login' ? undefined : route}
                            next={url.searchParams.get('next') ?? undefined}
                            notice={account.getNotice()}
                            onAuthenticated={account.authenticated}
                        />
                    ) : (
                        <AuthPage
                            key="signup"
                            mode="signup"
                            next={url.searchParams.get('next') ?? undefined}
                            onRegistered={account.registered}
                        />
                    )}
                </fieldset>
            )
        default:
            return <NotFoundPage />
    }
}
