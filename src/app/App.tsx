import { createElement, render } from '@navse200/my-react'
import { modals } from '../components/modal/manager.ts'
import { artistFeature } from '../features/artist/feature.ts'
import type { SearchKind } from '../features/music/api.ts'
import { createAlbum, createSearch } from '../features/music/controllers.ts'
import { favorites } from '../features/music/favorites.ts'
import { createPlaylists, createSharedPlaylist } from '../features/music/playlists.ts'
import { createPlayer } from '../shared/audio/player.ts'
import type { VanillaRouter } from '../shared/lib/VanillaRouter.ts'
import { connectionAvailable, observeConnection, subscribeConnection } from '../shared/offline/network.ts'
import { getCacheScope } from '../shared/offline/storage.ts'
import type { Track } from '../types/domain.ts'
import { createAccountActions } from './accountActions.tsx'
import { AppShell } from './AppShell.tsx'
import { createPlaybackQueue } from './playbackQueue.ts'
import { createPlaylistActions } from './playlistActions.tsx'
import { getAppLocation, replaceTrack } from './router.ts'
import { RoutePage } from './RoutePage.tsx'
import { createSession } from './session.ts'
import { appStore } from './store.ts'

const searchKind = (value: string | null): SearchKind =>
    value === 'tracks' || value === 'artists' || value === 'albums' ? value : 'all'

/**
 * Запускает приложение и подписывает его на изменения данных и маршрута.
 * @returns Функцию очистки подписок, запросов и плеера при размонтировании.
 */
export const mountApp = (container: HTMLElement, router: VanillaRouter) => {
    const stopObserving = observeConnection()
    appStore.reset()
    const session = createSession()
    const player = createPlayer()
    let pendingTrackId: string | undefined
    let visibleTracks: Track[] = []
    const playback = createPlaybackQueue(player, renderCurrent, track => {
        pendingTrackId = undefined
        const present = visibleTracks.some(item => String(item.id) === String(track.id))
        replaceTrack(router, present ? String(track.id) : undefined)
    })
    const artist = artistFeature.createController()
    const playlists = createPlaylists()
    const sharedPlaylist = createSharedPlaylist()
    const albumController = createAlbum()
    const search = createSearch()
    const picker = createSearch(true)
    const playlistActions = createPlaylistActions(playlists, picker, session, router)
    const account = createAccountActions(session, router, () => {
        playback.reset()
        appStore.reset()
        artist.reset()
        albumController.reset()
    })
    void favorites.load(null, true)
    let disposed = false
    let searchVisit = 0

    const updateSearch = (query: string, tab: SearchKind) => {
        pendingTrackId = undefined
        const params = new URLSearchParams()
        const trimmedQuery = query.trim()
        if (trimmedQuery) params.set('q', trimmedQuery)
        if (tab !== 'all') params.set('type', tab)
        // Навигация вызвала бы syncRoute и отправила запрос сразу.
        window.history.replaceState(window.history.state, '', params.size ? `/search?${params}` : '/search')
        search.loadDebounced(query, tab)
    }

    const retryFavorites = () => void favorites.load(session.getState().user?.id ?? null, true)
    const retry = async () => {
        await session.restore()
        if (disposed) return
        retryFavorites()
        if (session.getState().status === 'ready') {
            appStore.setState({ status: 'idle', offline: false })
            playlists.refresh()
        }
        syncRoute(true)
        renderCurrent()
    }

    function renderCurrent() {
        if (disposed) return
        const location = getAppLocation(router)
        const { route, id, title, needsSession } = location
        const sessionState = session.getState()
        const { user, status, error } = sessionState
        const catalog = appStore.getState()
        const favoriteState = favorites.getState()
        const library = playlists.getState()
        const shared = sharedPlaylist.getState()
        const artistState = artist.getState()
        const albumState = albumController.getState()
        const searchState = search.getState()

        const currentArtist = artistState.id === id ? artistState.artist : undefined
        const album = albumState.id === id ? albumState.album : null
        const playlist = user && library.detailId === id ? library.detail : null
        const favoriteTracks = Object.values(favoriteState.tracks).filter(track => favoriteState.ids[String(track.id)])
        const favoriteCount = Object.values(favoriteState.ids).filter(Boolean).length
        const routeQueues: Partial<Record<typeof route, Track[]>> = {
            artist: currentArtist?.tracks ?? [],
            album: album?.tracks ?? [],
            search: searchState.results.tracks,
            playlist: playlist?.tracks ?? [],
            'shared-playlist': shared.token === id ? (shared.detail?.tracks ?? []) : [],
            favorites: favoriteTracks,
        }
        const routeQueue = routeQueues[route] ?? catalog.tracks
        visibleTracks = route === 'home' ? catalog.tracks : (routeQueues[route] ?? [])
        const linkedTrack = location.trackId
            ? visibleTracks.find(track => String(track.id) === location.trackId)
            : undefined
        if (linkedTrack && pendingTrackId === location.trackId) {
            pendingTrackId = undefined
            playback.prepare(linkedTrack, routeQueue)
        }
        const { queue, activeTrack } = playback.sync(
            routeQueue,
            needsSession || route === 'home' || route === 'shared-playlist',
        )
        const data = route === 'artist' ? artistState : route === 'album' ? albumState : catalog
        const offline =
            !connectionAvailable() ||
            status === 'offline' ||
            ((route === 'home' || route === 'artist' || route === 'album') && data.offline)
        document.title = `${title} — На все 200`

        // Сбрасываем локальное состояние страницы при смене ID или новом входе в поиск.
        const pageKey = route === 'search' ? `search:${searchVisit}` : JSON.stringify([route, id])
        render(
            <AppShell
                layout={{
                    session,
                    player,
                    tracks: queue,
                    route,
                    user,
                    onTrackSelect: playback.selectTrack,
                    activeTrack,
                    sessionError: error,
                    playlists: user ? library.items : [],
                    favoriteCount,
                    playlistId: route === 'playlist' ? (playlist?.id ?? id) : undefined,
                    onCreatePlaylist: user ? playlistActions.create : undefined,
                }}
                sessionStatus={status}
                needsSession={needsSession}
                onRetry={retry}
                importMessage={library.importMessage}
                importFailed={library.importFailed}
                onRetryImport={playlists.retryImport}
                favoritesError={favoriteState.error}
                onRetryFavorites={retryFavorites}
            >
                <RoutePage
                    key={pageKey}
                    location={location}
                    session={sessionState}
                    account={account}
                    offline={offline}
                    catalog={catalog}
                    artist={currentArtist}
                    album={{
                        detail: album,
                        status: albumState.id === id ? albumState.status : 'loading',
                        error: albumState.error,
                        onRetry: () => void albumController.load(id),
                    }}
                    sharedPlaylist={{
                        detail: shared.token === id ? shared.detail : null,
                        status: shared.token === id ? shared.status : 'loading',
                        error: shared.error,
                        onRetry: () => void sharedPlaylist.load(id),
                    }}
                    playlist={{
                        detail: playlist,
                        status: library.detailId === id ? library.detailStatus : 'loading',
                        error: library.detailError,
                        onRetry: () => void playlists.loadDetail(id),
                    }}
                    library={library}
                    playlistActions={playlistActions}
                    favorites={{
                        tracks: favoriteTracks,
                        count: favoriteCount,
                        status: favoriteState.status === 'loading' ? 'loading' : 'ready',
                    }}
                    search={{
                        state: searchState,
                        onChange: updateSearch,
                        onMore: search.more,
                        onRetry: search.retry,
                    }}
                    trackList={{
                        linkedTrackId: linkedTrack?.id,
                        activeTrack,
                        onTrackSelect: track => playback.playFrom(track, routeQueue),
                        tracksStatus: data.status === 'idle' ? 'loading' : data.status,
                        tracksError: data.error,
                        onTracksRetry:
                            route === 'artist' ? () => void artist.load(id, getCacheScope()) : appStore.loadCatalog,
                    }}
                    onPlay={playback.playFrom}
                    onLibraryRetry={playlists.loadList}
                />
            </AppShell>,
            container,
        )
        modals.afterRender()
    }

    const syncRoute = (force = false) => {
        if (disposed) return
        const { route, id, url, needsSession } = getAppLocation(router)
        if (route === 'shared-playlist') {
            if (force || sharedPlaylist.getState().token !== id) void sharedPlaylist.load(id)
            if (session.getState().status === 'idle') void session.restore()
            return
        }
        if (route === 'home') {
            if (session.getState().status === 'idle') {
                void session.restore().then(() => syncRoute())
                return
            }
            if (appStore.getState().status === 'idle') void appStore.loadCatalog()
            return
        }
        if (!needsSession) return
        const { user, status } = session.getState()
        if (status === 'idle') {
            void session.restore().then(() => syncRoute())
            return
        }
        if ((status === 'ready' || status === 'offline') && !user && route === 'favorites') {
            router.navigate('/login?next=/favorites', { replace: true })
            return
        }
        if (status === 'ready' && !user && route === 'profile') {
            appStore.reset()
            artist.reset()
            playback.clearSelectedTrack()
            router.navigate('/login?next=/profile', { replace: true })
            return
        }
        if (status !== 'ready' && status !== 'offline') return
        if (route === 'search') {
            const query = url.searchParams.get('q') ?? ''
            const kind = searchKind(url.searchParams.get('type'))
            const loaded = search.getState()
            if (force || loaded.query !== query.trim() || loaded.kind !== kind) search.load(query, kind)
        } else if (route === 'artist' && (force || artist.getState().id !== id)) {
            void artist.load(id, getCacheScope())
        } else if (route === 'album' && (force || albumController.getState().id !== id)) {
            void albumController.load(id)
        } else if (route === 'playlist' && user && (force || playlists.getState().detailId !== id)) {
            void playlists.loadDetail(id)
        }
    }

    const handleRoute = () => {
        modals.close()
        artist.cancel()
        const { route, url, trackId } = getAppLocation(router)
        pendingTrackId = trackId
        if (route === 'search') searchVisit++
        else search.cancel()
        picker.cancel()
        if (route !== 'album') albumController.cancel()
        sharedPlaylist.clear()
        if (route !== 'playlist') playlists.clearDetail()
        if (playlists.getState().notice?.href !== url.pathname) playlists.clearNotice()
        renderCurrent()
        container.querySelector<HTMLElement>('h1')?.focus()
        container.querySelector('.app-shell__content')?.scrollTo(0, 0)
        syncRoute(true)
    }

    const sessionChanged = () => {
        const { status, user } = session.getState()
        if (status === 'ready' || status === 'offline') {
            if (!user && modals.getState().content) modals.close()
            playlists.load(user?.id ?? null, status === 'ready')
            void favorites.load(user?.id ?? null)
        }
        renderCurrent()
    }
    const connectionChanged = () => {
        if (!connectionAvailable()) modals.close()
        renderCurrent()
        if (connectionAvailable())
            queueMicrotask(() => {
                if (!disposed) void retry()
            })
    }
    const modalChanged = () => {
        if (!modals.getState().content) picker.cancel()
        renderCurrent()
    }

    const unsubscribe = [
        session.subscribe(sessionChanged),
        ...[favorites, player, artist, appStore, playlists, sharedPlaylist, albumController, search, picker].map(
            store => store.subscribe(renderCurrent),
        ),
        modals.subscribe(modalChanged),
        subscribeConnection(connectionChanged),
    ]
    renderCurrent()
    router.on('route', handleRoute).listen()
    return () => {
        disposed = true
        unsubscribe.forEach(stop => stop())
        stopObserving()
        session.destroy()
        artist.destroy()
        playlists.destroy()
        sharedPlaylist.clear()
        albumController.cancel()
        search.cancel()
        picker.cancel()
        playback.dispose()
        player.dispose()
        router.off('route', handleRoute).destroy()
        modals.close()
        render(null, container)
    }
}
