import { createPlayer, type PlaybackState } from '../../shared/audio/player.ts'
import type { Track } from '../../types/domain.ts'
import { getSearch } from '../music/api.ts'
import {
    clearRoomInvite,
    loadRoomHistory,
    loadRoomPlaylist,
    roomPath,
    roomRequest,
    RoomError,
    type RoomItem,
    type RoomSnapshot,
} from './api.ts'
import { openRoomSocket, type RoomCommand } from './socket.ts'

type Access = 'loading' | 'join' | 'ready' | 'closed' | 'unavailable' | 'failed'
type SearchStatus = 'idle' | 'loading' | 'ready' | 'failed'

interface RoomState {
    access: Access
    room?: RoomSnapshot
    playback?: PlaybackState
    pending: boolean
    disconnected: boolean
    playerBusy: boolean
    error: string
    notice: string
    addedItem: string
    query: string
    results: Track[]
    searchStatus: SearchStatus
    searchError: string
    historyOpen: boolean
    history: RoomItem[]
    historyStatus: 'loading' | 'ready' | 'failed'
    historyError: string
    qr: string
}

function message(error: unknown) {
    return error instanceof Error ? error.message : 'Не удалось обновить комнату.'
}

function randomId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 15) | 64
    bytes[8] = (bytes[8] & 63) | 128
    const chars = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
    return [chars.slice(0, 8), chars.slice(8, 12), chars.slice(12, 16), chars.slice(16, 20), chars.slice(20)].join('-')
}

export function createRoomController(
    id: string,
    host: boolean,
    invite: string,
    render: () => void,
    onUnauthorized: () => void,
    savePlaylist: (id: string, title: string, trackIds: string[], signal: AbortSignal) => Promise<void>,
) {
    const base = roomPath(id)
    const hostPath = base + '/host'
    const player = host ? createPlayer(undefined, false) : undefined
    const lease = host ? randomId() : ''
    const lifetime = new AbortController()
    const addRequests = new Map<string, string>()
    let activeItem = ''
    let endedItem = ''
    let leaseValidUntil = 0
    let retryTimer = 0
    let heartbeatTimer = 0
    let retryDelay = 1000
    let socket: ReturnType<typeof openRoomSocket> | undefined
    let opening = false
    let connected = false
    let leaseTimer = 0
    let searchTimer = 0
    let searchTask: AbortController | undefined
    let historyTask: AbortController | undefined
    let commandVersion = 0
    let positionReceivedAt = 0
    let loadingQr = false
    let state: RoomState = {
        access: 'loading',
        pending: false,
        disconnected: false,
        playerBusy: false,
        error: '',
        notice: '',
        addedItem: '',
        query: '',
        results: [],
        searchStatus: 'idle',
        searchError: '',
        historyOpen: false,
        history: [],
        historyStatus: 'loading',
        historyError: '',
        qr: '',
    }

    const update = (patch: Partial<RoomState>) => {
        if (lifetime.signal.aborted) return
        state = { ...state, ...patch }
        render()
    }
    const getInvite = () =>
        state.room?.invite ? new URL(base + '#invite=' + state.room.invite, window.location.origin).href : ''

    const position = () => {
        if (state.room?.has_lease && state.playback) return state.playback.currentTime
        if (!state.room) return 0
        const elapsed = state.room.playing && !state.disconnected ? performance.now() - positionReceivedAt : 0
        return (state.room.position_ms + elapsed) / 1000
    }

    const apply = (room: RoomSnapshot, authority?: boolean, renewed = false) => {
        if (lifetime.signal.aborted || state.access === 'closed' || (state.room && room.revision < state.room.revision))
            return
        const historyChanged = state.historyOpen && (state.disconnected || room.revision !== state.room?.revision)
        const item = room.current?.id ?? ''
        if (player && item !== activeItem) {
            const duplicate = state.room?.current?.track.id === room.current?.track.id
            activeItem = item
            if (duplicate) {
                player.pause()
                player.seek(0)
            }
            player.setTrack(room.current?.track)
        }
        if (authority === true && renewed) {
            leaseValidUntil = performance.now() + 21000
            window.clearTimeout(leaseTimer)
            leaseTimer = window.setTimeout(() => {
                player?.pause()
                if (state.room) update({ room: { ...state.room, has_lease: false }, disconnected: true })
            }, 21000)
        }
        if (authority === false) {
            leaseValidUntil = 0
            window.clearTimeout(leaseTimer)
            if (player?.getState().playing) player.pause()
        }
        positionReceivedAt = performance.now()
        update({
            access: 'ready',
            room: { ...room, has_lease: authority ?? state.room?.has_lease ?? false },
            playback: player?.getState(),
            playerBusy: authority === false,
            disconnected: false,
        })
        if (historyChanged) void refreshHistory()
        if (getInvite() && !loadingQr) {
            loadingQr = true
            void import('qrcode')
                .then(qr => qr.toDataURL(getInvite(), { width: 256, margin: 4, errorCorrectionLevel: 'M' }))
                .then(qr => update({ qr }))
                .catch(() => {
                    loadingQr = false
                })
        }
    }

    async function refreshHistory() {
        historyTask?.abort()
        const request = new AbortController()
        historyTask = request
        update({ historyStatus: 'loading', historyError: '' })
        try {
            const history = await loadRoomHistory(base, AbortSignal.any([lifetime.signal, request.signal]))
            if (!request.signal.aborted) update({ history, historyStatus: 'ready' })
        } catch (error) {
            if (request.signal.aborted || lifetime.signal.aborted) return
            if (error instanceof RoomError && error.status === 401) {
                handleError(error)
                return
            }
            update({ historyStatus: 'failed', historyError: message(error) })
        }
    }

    const handleError = (error: unknown, background = false) => {
        if (lifetime.signal.aborted) return
        if (error instanceof RoomError) {
            if (error.code === 'room_closed') {
                player?.pause()
                update({ access: 'closed', error: error.message, notice: '' })
                return
            }
            if (error.code === 'room_not_found' || error.code === 'invalid_invite') {
                player?.pause()
                update({ access: 'unavailable', error: 'Ссылка-приглашение недействительна или устарела.' })
                return
            }
            if (error.status === 401) {
                player?.pause()
                onUnauthorized()
                return
            }
            if (error.code === 'room_not_joined') {
                update({
                    access: invite ? 'join' : 'unavailable',
                    error: invite ? '' : error.message,
                })
                return
            }
        }
        if (background && state.room) {
            if (performance.now() >= leaseValidUntil) player?.pause()
            const seconds = position()
            update({
                room: { ...state.room, position_ms: Math.round(seconds * 1000) },
                disconnected: true,
            })
            return
        }
        if (background && !state.room) {
            update({ access: 'failed', error: message(error) })
            return
        }
        update({ error: message(error), notice: '' })
    }

    const send = async (command: RoomCommand) => {
        if (!socket || !connected) throw new Error('??????????????? ????? ? ????????.')
        return socket.send(command)
    }

    const sendRoom = async (command: RoomCommand) => {
        const room = await send(command)
        if (!room) throw new Error('?????? ?? ?????? ????????? ???????.')
        return room
    }

    const control = (action: string, data: Record<string, unknown> = {}) =>
        sendRoom({ action: 'control', control: { Action: action, Lease: lease, ...data } })

    const heartbeat = async (current: ReturnType<typeof openRoomSocket>) => {
        const version = commandVersion
        try {
            if (!host) {
                await send({ action: 'ping' })
            } else {
                const playback = player?.getState()
                const room = await control(
                    'heartbeat',
                    !state.pending && state.room?.has_lease && playback && playback.duration > 0
                        ? { Revision: state.room.revision, PositionMS: Math.round(playback.currentTime * 1000) }
                        : undefined,
                )
                if (socket !== current) return
                apply(room, room.has_lease, true)
                if (
                    version === commandVersion &&
                    room.has_lease &&
                    !state.pending &&
                    room.current &&
                    player?.getState().playing !== room.playing
                ) {
                    await publishPlayback(version)
                }
            }
        } catch (error) {
            if (socket !== current) return
            if (error instanceof RoomError && error.code === 'room_player_busy') {
                if (state.room) apply(state.room, false)
            } else if (error instanceof RoomError) {
                handleError(error, true)
                current.close()
            }
        } finally {
            if (socket === current && !lifetime.signal.aborted) {
                heartbeatTimer = window.setTimeout(() => void heartbeat(current), 8000)
            }
        }
    }

    const scheduleReconnect = () => {
        if (lifetime.signal.aborted || ['join', 'closed', 'unavailable'].includes(state.access)) return
        window.clearTimeout(retryTimer)
        retryTimer = window.setTimeout(retry, retryDelay)
        retryDelay = Math.min(retryDelay * 2, 8000)
    }

    const retry = () => {
        window.clearTimeout(retryTimer)
        if (opening || socket || lifetime.signal.aborted || state.access === 'closed') return
        opening = true
        void roomRequest(host ? hostPath : base, 'GET', undefined, lifetime.signal)
            .then(() => {
                if (lifetime.signal.aborted) return
                const current = openRoomSocket(
                    base,
                    host,
                    room => {
                        if (socket !== current || lifetime.signal.aborted) return
                        const first = !connected
                        connected = true
                        retryDelay = 1000
                        apply(room)
                        if (first) {
                            if (invite) {
                                clearRoomInvite(id)
                                invite = ''
                            }
                            void heartbeat(current)
                        }
                    },
                    error => {
                        if (socket === current) handleError(error, true)
                    },
                    () => {
                        if (socket !== current) return
                        socket = undefined
                        connected = false
                        window.clearTimeout(heartbeatTimer)
                        if (lifetime.signal.aborted || ['join', 'closed', 'unavailable'].includes(state.access)) return
                        handleError(new Error('????? ? ???????? ????????.'), true)
                        scheduleReconnect()
                    },
                )
                socket = current
            })
            .catch(error => {
                if (error instanceof RoomError && error.status === 404) {
                    handleError(new RoomError(error.message, 'room_not_found', error.status), true)
                } else handleError(error, true)
                scheduleReconnect()
            })
            .finally(() => {
                opening = false
            })
    }

    const task = async (run: () => Promise<void>) => {
        if (state.pending || lifetime.signal.aborted) return false
        commandVersion++
        update({ pending: true, error: '', notice: '', addedItem: '' })
        try {
            await run()
            return !lifetime.signal.aborted
        } catch (error) {
            handleError(error)
            return false
        } finally {
            update({ pending: false })
            if (endedItem) {
                const next = endedItem === activeItem && state.access === 'ready'
                endedItem = ''
                if (next) queueMicrotask(() => void advance())
            }
        }
    }

    const publishPlayback = async (version = commandVersion) => {
        if (!player || !activeItem) return
        const playback = player.getState()
        const room = await control('playback', {
            Expected: activeItem,
            Playing: playback.playing,
            PositionMS: Math.round(playback.currentTime * 1000),
        })
        if (version === commandVersion) apply(room, room.has_lease)
    }

    const advance = async (direction: 'next' | 'previous' = 'next') => {
        if (lifetime.signal.aborted || !player || !state.room?.has_lease || performance.now() >= leaseValidUntil) return
        await task(async () => {
            const room = await control(direction, { Expected: activeItem })
            apply(room, room.has_lease)
            if (room.current) {
                await player.play()
                await publishPlayback()
            }
        })
    }

    player?.setOnEnded(() => {
        if (state.pending) endedItem = activeItem
        else void advance()
    })
    const unsubscribe = player?.subscribe(() => update({ playback: player.getState() }))
    const reconnect = () => retry()
    window.addEventListener('online', reconnect)
    const resume = () => {
        if (document.visibilityState === 'visible' && state.access === 'ready') retry()
    }
    document.addEventListener('visibilitychange', resume)

    async function search(query: string) {
        searchTask?.abort()
        const controller = new AbortController()
        searchTask = controller
        try {
            const result = await getSearch(
                query,
                'tracks',
                0,
                AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
            )
            if (!controller.signal.aborted) update({ results: result.tracks, searchStatus: 'ready', searchError: '' })
        } catch (error) {
            if (!controller.signal.aborted) update({ searchStatus: 'failed', searchError: message(error) })
        }
    }

    const positionTimer = window.setInterval(() => {
        if (
            state.access === 'ready' &&
            state.room?.playing &&
            !state.room.has_lease &&
            !state.disconnected &&
            window.location.pathname === (host ? hostPath : base)
        )
            render()
    }, 500)

    return {
        href: host ? hostPath : base,
        host,
        dismissInvite: () => clearRoomInvite(id),
        acceptInvite(next: string) {
            if (!next || next === invite || state.access === 'closed') return
            invite = next
            if (state.access === 'failed' || state.access === 'unavailable' || state.access === 'join') {
                update({ access: 'loading', error: '' })
                retry()
            }
        },
        getState: () => state,
        position,
        getInvite,
        retry,
        clearError: () => update({ error: '', searchError: '' }),
        start: retry,
        join: () =>
            task(async () => {
                await roomRequest(base + '/join', 'POST', { invite }, lifetime.signal)
                if (lifetime.signal.aborted) return
                clearRoomInvite(id)
                invite = ''
                update({ access: 'loading' })
                retry()
            }),
        search(query: string) {
            window.clearTimeout(searchTimer)
            searchTask?.abort()
            const text = query.trim()
            update({ query, searchStatus: text ? 'loading' : 'idle', results: [], searchError: '' })
            if (text) searchTimer = window.setTimeout(() => void search(text), 280)
        },
        retrySearch: () => void search(state.query.trim()),
        add: async (track: Track, fromSearch = false) => {
            const added = await task(async () => {
                if (fromSearch) update({ searchError: '' })
                const trackId = String(track.id)
                const item = addRequests.get(trackId) ?? randomId()
                addRequests.set(trackId, item)
                const room = await sendRoom({ action: 'add', item, track: trackId })
                addRequests.delete(trackId)
                apply(room)
                update({ notice: `«${track.title}» добавлен в очередь.`, addedItem: item })
            })
            if (!added && fromSearch && state.error && state.access === 'ready') {
                update({ searchError: state.error, error: '' })
            }
            return added
        },
        rename: (title: string) => task(async () => apply(await sendRoom({ action: 'rename', title }))),
        setVolume: (volume: number) => player?.setVolume(volume),
        toggleMute: () => player?.toggleMute(),
        setHistoryOpen(open: boolean) {
            update({ historyOpen: open, error: '', notice: '' })
            if (open) void refreshHistory()
            else historyTask?.abort()
        },
        refreshHistory,
        reorder: (order: string[], revision: number) =>
            task(async () => apply(await control('reorder', { Order: order, Revision: revision }))),
        previous: () => advance('previous'),
        next: () => advance(),
        play: () => {
            if (!player || !state.room?.has_lease || performance.now() >= leaseValidUntil) return
            if (!activeItem) return advance()
            return task(async () => {
                if (player.getState().playing) player.pause()
                else await player.play()
                await publishPlayback()
            })
        },
        remove: (item: string) =>
            task(async () =>
                apply(host ? await control('remove', { Item: item }) : await sendRoom({ action: 'remove', item })),
            ),
        finish: (save: boolean) =>
            task(async () => {
                if (save) {
                    const { title, trackIds } = await loadRoomPlaylist(base, lifetime.signal)
                    if (!trackIds.length) throw new Error('В комнате больше нет треков для сохранения.')
                    await savePlaylist(id, title, trackIds, lifetime.signal)
                }
                await send({ action: host ? 'close' : 'leave' })
                commandVersion++
                player?.pause()
                clearRoomInvite(id)
                update({ access: 'closed', error: '', notice: '' })
            }),
        dispose() {
            lifetime.abort()
            searchTask?.abort()
            socket?.close()
            socket = undefined
            window.clearTimeout(heartbeatTimer)
            window.clearTimeout(retryTimer)
            window.clearTimeout(leaseTimer)
            window.clearTimeout(searchTimer)
            window.clearInterval(positionTimer)
            window.removeEventListener('online', reconnect)
            document.removeEventListener('visibilitychange', resume)
            unsubscribe?.()
            player?.dispose()
        },
    }
}

export type RoomController = ReturnType<typeof createRoomController>
