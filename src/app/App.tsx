import { createElement, render } from '@navse200/my-react'
import { modals } from '../components/modal/manager.ts'
import { PlayerQueue } from '../components/player/PlayerQueue.tsx'
import { artistFeature } from '../features/artist/feature.ts'
import type { SearchKind } from '../features/music/api.ts'
import { createAlbum, createSearch } from '../features/music/controllers.ts'
import { favorites } from '../features/music/favorites.ts'
import { createPlaylists, createSharedPlaylist } from '../features/music/playlists.ts'
import { createMusicPortrait } from '../features/musicPortrait/controller.ts'
import { loadCurrentRoom, readRoomInvite, RoomError } from '../features/rooms/api.ts'
import { createRoomController, type RoomController } from '../features/rooms/controller.ts'
import { RoomEntryStatus, RoomLobby, RoomPage } from '../features/rooms/RoomPage.tsx'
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

interface RoomEntry {
    owner: string
    request: AbortController
    status: 'loading' | 'empty' | 'failed'
}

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
        const present = track && visibleTracks.some(item => String(item.id) === String(track.id))
        replaceTrack(router, present ? String(track.id) : undefined)
        if (!track && modals.getState().content?.key === 'player-queue') modals.close()
    })
    const artist = artistFeature.createController()
    const playlists = createPlaylists()
    const sharedPlaylist = createSharedPlaylist()
    const albumController = createAlbum()
    const search = createSearch()
    const picker = createSearch(true)
    const portrait = createMusicPortrait()
    const playlistActions = createPlaylistActions(playlists, picker, session, router)
    const openQueue = (addedTrack?: Track) =>
        modals.open(<PlayerQueue key="player-queue" playback={playback} addedTrack={addedTrack} />)
    const addToQueue = (track: Track) => openQueue(playback.addToQueue(track))
    const account = createAccountActions(session, router, () => {
        player.setListeningSession(null, false)
        roomController?.setListeningSession(null, false)
        portrait.reset()
        playback.reset()
        appStore.reset()
        artist.reset()
        albumController.reset()
    })
    void favorites.load(null, true)
    let disposed = false
    let searchVisit = 0
    let roomController: RoomController | undefined
    let roomKey = ''
    let roomOwner: string | undefined
    let roomEntry: RoomEntry | undefined
    let roomEntryTarget = ''

    const resetRoomEntry = () => {
        roomEntry?.request.abort()
        roomEntry = undefined
    }

    const lookupRoom = (owner: string) => {
        resetRoomEntry()
        const request = new AbortController()
        const entry: RoomEntry = { owner, request, status: 'loading' }
        roomEntry = entry
        void loadCurrentRoom(request.signal)
            .then(path => {
                if (request.signal.aborted) return
                if (path) {
                    roomEntryTarget = path
                    router.navigate(path, { replace: true })
                } else {
                    entry.status = 'empty'
                    renderCurrent()
                }
            })
            .catch(error => {
                if (request.signal.aborted) return
                if (error instanceof RoomError && error.status === 401) {
                    session.clear()
                    return
                }
                entry.status = 'failed'
                renderCurrent()
            })
    }

    const roomChanged = () => {
        const current = roomController
        if (current && roomEntryTarget === current.href) {
            const { access } = current.getState()
            if (access === 'ready') roomEntryTarget = ''
            if (access === 'closed' || access === 'unavailable') {
                roomEntryTarget = ''
                router.navigate('/rooms', { replace: true })
                return
            }
        }
        renderCurrent()
    }

    const syncRoom = () => {
        const { route, id, url } = getAppLocation(router)
        const { user, status } = session.getState()
        const host = route === 'room-host'
        const inRoom = host || route === 'room-guest'
        const nextKey = inRoom && user ? `${route}:${id}:${user.id}` : ''
        const owner = user ? String(user.id) : undefined
        if (roomEntry && roomEntry.owner !== owner) resetRoomEntry()
        if (
            roomController &&
            (roomOwner !== owner || (inRoom ? roomKey !== nextKey : roomController.getState().access !== 'ready'))
        ) {
            if (roomOwner !== owner) roomController.setListeningSession(null, false)
            roomController.dispose()
            roomController = undefined
            roomKey = ''
            roomOwner = undefined
        }
        if (route !== 'rooms' && !inRoom) return
        if (status === 'idle') void session.restore()
        if (status !== 'ready') return
        const invite = route === 'room-guest' ? readRoomInvite(id) : ''
        if (!user) {
            router.navigate(`/login?next=${encodeURIComponent(url.pathname)}`, { replace: true })
        } else if (route === 'rooms') {
            if (!roomEntry && url.searchParams.get('create') !== '1') lookupRoom(String(user.id))
        } else if (inRoom) {
            if (roomController) {
                roomController.acceptInvite(invite)
                if (roomController.getState().access === 'ready') roomEntryTarget = ''
            } else {
                roomKey = nextKey
                roomOwner = owner
                roomController = createRoomController(id, host, invite, roomChanged, session.clear, playlists.saveRoom)
                roomController.setListeningSession(user.id, !session.getState().pending)
                roomController.start()
            }
        }
    }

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
    const retryPortrait = () => {
        const { user, status } = session.getState()
        if (user && (status === 'ready' || status === 'offline')) void portrait.load(user.id, true)
    }
    const retry = async () => {
        await session.restore()
        if (disposed) return
        retryFavorites()
        if (session.getState().status === 'ready') {
            if (getAppLocation(router).route === 'rooms' && roomEntry?.status === 'failed') {
                lookupRoom(roomEntry.owner)
            }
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
        const inRoom = route === 'room-host' || route === 'room-guest'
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
        const connectedRoom = roomController?.getState()
        const roomActive = connectedRoom?.access === 'ready'
        const roomHasAudio = roomActive && roomController?.host && connectedRoom.room?.has_lease
        const catalogAudio = !inRoom && !roomHasAudio
        visibleTracks = route === 'home' ? catalog.tracks : (routeQueues[route] ?? [])
        const linkedTrack = location.trackId
            ? visibleTracks.find(track => String(track.id) === location.trackId)
            : undefined
        const collectionReady =
            (route === 'artist' && artistState.id === id && artistState.status === 'ready') ||
            (route === 'album' && albumState.id === id && albumState.status === 'ready')
        if (pendingTrackId && pendingTrackId === location.trackId) {
            if (route === 'album' || route === 'artist') {
                if (collectionReady && (status === 'ready' || status === 'offline')) {
                    pendingTrackId = undefined
                    if (linkedTrack && catalogAudio) {
                        playback.playFrom(linkedTrack, routeQueue)
                        return
                    }
                }
            } else if (linkedTrack && catalogAudio) {
                pendingTrackId = undefined
                playback.prepare(linkedTrack, routeQueue)
            }
        }
        const { queue, activeIndex, activeTrack } = playback.sync(
            routeQueue,
            catalogAudio && (needsSession || route === 'home' || route === 'shared-playlist'),
        )
        const room = roomActive ? connectedRoom.room : undefined
        const roomTrack = room?.current?.track
        const roomPlayback = connectedRoom?.playback
        const canControlRoom = roomHasAudio && !connectedRoom.pending && !connectedRoom.disconnected
        const roomPlayer =
            inRoom && room && roomController
                ? {
                      track: roomTrack,
                      options: {
                          playback: {
                              playing: roomHasAudio ? Boolean(roomPlayback?.playing) : room.playing,
                              currentTime: roomController.position(),
                              duration:
                                  (roomHasAudio && roomPlayback?.duration) || (roomTrack?.duration_ms ?? 0) / 1000,
                              volume: roomPlayback?.volume ?? 0,
                              muted: roomPlayback?.muted ?? false,
                          },
                          controls: roomController.host
                              ? {
                                    play:
                                        canControlRoom && (roomTrack || room.queue.length)
                                            ? roomController.play
                                            : undefined,
                                    previous: canControlRoom && room.has_previous ? roomController.previous : undefined,
                                    next: canControlRoom && room.queue.length ? roomController.next : undefined,
                                    setVolume: roomHasAudio ? roomController.setVolume : undefined,
                                    toggleMute: roomHasAudio ? roomController.toggleMute : undefined,
                                }
                              : undefined,
                      },
                  }
                : undefined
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
                    queueLength: queue.length,
                    activeIndex,
                    onQueueOpen: () => openQueue(),
                    route,
                    user,
                    onTrackSelect: index => {
                        if (catalogAudio) playback.selectTrack(index)
                    },
                    activeTrack: catalogAudio ? activeTrack : undefined,
                    roomPlayer,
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
                {route === 'rooms' ? (
                    status === 'ready' &&
                    user &&
                    (roomEntry?.status === 'empty' || location.url.searchParams.get('create') === '1') ? (
                        <RoomLobby navigate={url => router.navigate(url)} />
                    ) : (
                        <RoomEntryStatus
                            retry={
                                roomEntry?.status === 'failed' || status === 'offline' ? () => void retry() : undefined
                            }
                        />
                    )
                ) : inRoom ? (
                    roomController ? (
                        <RoomPage
                            key={roomKey}
                            controller={roomController}
                            host={route === 'room-host'}
                            navigate={url => router.navigate(url)}
                        />
                    ) : (
                        <p role="status">Для входа в комнату подключитесь к интернету.</p>
                    )
                ) : (
                    <RoutePage
                        key={pageKey}
                        location={location}
                        session={sessionState}
                        account={account}
                        portrait={{ state: portrait.getState(), onRetry: retryPortrait }}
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
                            trackActions: {
                                addToQueue: catalogAudio ? addToQueue : undefined,
                                addToPlaylist: playlistActions.addToPlaylist,
                            },
                            onTrackSelect: track => {
                                if (catalogAudio) playback.playFrom(track, routeQueue)
                            },
                            tracksStatus: data.status === 'idle' ? 'loading' : data.status,
                            tracksError: data.error,
                            onTracksRetry:
                                route === 'artist' ? () => void artist.load(id, getCacheScope()) : appStore.loadCatalog,
                        }}
                        onPlay={playback.playFrom}
                        onLibraryRetry={playlists.loadList}
                    />
                )}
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
        if (route === 'rooms' || route === 'room-host' || route === 'room-guest') return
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
            playback.reset()
            router.navigate('/login?next=/profile', { replace: true })
            return
        }
        if (route === 'music-portrait' && (status === 'ready' || status === 'offline')) {
            if (user) void portrait.load(user.id, force)
            else router.navigate('/login?next=/profile/music-portrait', { replace: true })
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
        const { route, url, trackId } = getAppLocation(router)
        pendingTrackId = trackId
        modals.close()
        artist.cancel()
        if (route !== 'music-portrait') portrait.reset()
        resetRoomEntry()
        if (url.pathname !== roomEntryTarget) roomEntryTarget = ''
        if (route === 'search') searchVisit++
        else search.cancel()
        picker.cancel()
        if (route !== 'album') albumController.cancel()
        sharedPlaylist.clear()
        if (route !== 'playlist') playlists.clearDetail()
        if (playlists.getState().notice?.href !== url.pathname) playlists.clearNotice()
        syncRoom()
        renderCurrent()
        container.querySelector<HTMLElement>('h1')?.focus()
        container.querySelector('.app-shell__content')?.scrollTo(0, 0)
        syncRoute(true)
    }

    const sessionChanged = () => {
        const { status, user, pending } = session.getState()
        const ready = status === 'ready' && !pending
        player.setListeningSession(user?.id ?? null, ready)
        roomController?.setListeningSession(user?.id ?? null, ready && roomOwner === String(user?.id))
        if (portrait.getState().owner !== (user?.id ?? null)) portrait.reset()
        syncRoom()
        if (status === 'ready' || status === 'offline') {
            if (!user && modals.getState().content) modals.close()
            playlists.load(user?.id ?? null, status === 'ready')
            void favorites.load(user?.id ?? null)
            if (getAppLocation(router).route === 'music-portrait') syncRoute()
        }
        renderCurrent()
    }
    const connectionChanged = () => {
        if (!connectionAvailable() && !getAppLocation(router).route.startsWith('room-')) modals.close()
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
        ...[
            favorites,
            player,
            artist,
            appStore,
            playlists,
            sharedPlaylist,
            albumController,
            search,
            picker,
            portrait,
        ].map(store => store.subscribe(renderCurrent)),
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
        portrait.reset()
        playback.dispose()
        player.dispose()
        roomController?.dispose()
        resetRoomEntry()
        router.off('route', handleRoute).destroy()
        modals.close()
        render(null, container)
    }
}
