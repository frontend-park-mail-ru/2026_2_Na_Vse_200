import { isRecord, readApiError, requestJson } from '../../shared/api/request.ts'
import type { Track } from '../../types/domain.ts'
import { isTrack } from '../music/api.ts'

export interface RoomItem {
    id: string
    added_by: string
    can_remove: boolean
    track: Track
}

export interface RoomSnapshot {
    id: string
    title: string
    revision: number
    expires_at: string
    invite?: string
    guest_count: number
    playing: boolean
    position_ms: number
    host_online: boolean
    has_lease: boolean
    has_tracks: boolean
    has_previous: boolean
    current: RoomItem | null
    queue: RoomItem[]
}

export class RoomError extends Error {
    constructor(
        message: string,
        readonly code: string,
        readonly status: number,
    ) {
        super(message)
    }
}

export function roomPath(id: string) {
    return '/rooms/' + encodeURIComponent(id)
}

export function parseRoomInvite(value: string) {
    try {
        const url = new URL(value.trim(), window.location.origin)
        const id = /^\/rooms\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(url.pathname)?.[1]
        const invite = new URLSearchParams(url.hash.slice(1)).get('invite')
        if (
            url.origin !== window.location.origin ||
            url.username ||
            url.password ||
            !id ||
            !invite ||
            !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(invite)
        )
            return null
        return roomPath(id.toLowerCase()) + '#invite=' + invite.toLowerCase()
    } catch {
        return null
    }
}

export function roomTitleError(value: string) {
    const length = Array.from(value.trim()).length
    if (length < 1 || length > 60) return 'Введите название от 1 до 60 символов.'
    for (const character of value) {
        const code = character.codePointAt(0) ?? 0
        if (code < 32 || (code >= 127 && code <= 159) || code === 0x2028 || code === 0x2029 || code === 0xfffd)
            return 'Уберите переносы строк и управляющие символы.'
    }
    return ''
}

export function readRoomInvite(id: string) {
    const invite = new URLSearchParams(window.location.hash.slice(1)).get('invite') ?? ''
    try {
        const key = `2une:room-invite:${id}`
        if (invite) sessionStorage.setItem(key, invite)
        return invite || sessionStorage.getItem(key) || ''
    } catch {
        return invite
    }
}

export function clearRoomInvite(id: string) {
    if (window.location.pathname === roomPath(id) && window.location.hash) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
    try {
        sessionStorage.removeItem(`2une:room-invite:${id}`)
    } catch {
        return
    }
}

function isRoomItem(item: unknown): item is RoomItem {
    return (
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.added_by === 'string' &&
        typeof item.can_remove === 'boolean' &&
        isTrack(item.track)
    )
}

export function isSnapshot(room: unknown): room is RoomSnapshot {
    return (
        isRecord(room) &&
        typeof room.id === 'string' &&
        typeof room.title === 'string' &&
        Number.isSafeInteger(room.revision) &&
        typeof room.expires_at === 'string' &&
        (room.invite === undefined || typeof room.invite === 'string') &&
        Number.isSafeInteger(room.guest_count) &&
        typeof room.playing === 'boolean' &&
        typeof room.position_ms === 'number' &&
        Number.isSafeInteger(room.position_ms) &&
        room.position_ms >= 0 &&
        typeof room.host_online === 'boolean' &&
        typeof room.has_lease === 'boolean' &&
        typeof room.has_tracks === 'boolean' &&
        typeof room.has_previous === 'boolean' &&
        (room.current === null || isRoomItem(room.current)) &&
        Array.isArray(room.queue) &&
        room.queue.every(isRoomItem)
    )
}

export async function roomRequest(path: string, method = 'GET', data?: unknown, signal?: AbortSignal) {
    const result = await requestJson(path, {
        method,
        body: data === undefined ? undefined : JSON.stringify(data),
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : undefined,
        cache: 'no-store',
    })
    if (!result.response.ok) {
        const error = readApiError(result.body)
        throw new RoomError(error.message || 'Не удалось обновить комнату.', error.code, result.response.status)
    }
    return result.body
}

export async function loadRoomPlaylist(path: string, signal: AbortSignal) {
    const body = await roomRequest(path + '/playlist', 'GET', undefined, signal)
    if (
        !isRecord(body) ||
        typeof body.title !== 'string' ||
        !Array.isArray(body.track_ids) ||
        !body.track_ids.every(id => typeof id === 'string')
    )
        throw new Error('Не удалось получить треки комнаты.')
    return { title: body.title, trackIds: body.track_ids as string[] }
}

export async function loadCurrentRoom(signal: AbortSignal) {
    const body = await roomRequest('/rooms/current', 'GET', undefined, signal)
    if (isRecord(body) && typeof body.id === 'string') {
        if (!body.id) return null
        if (body.role === 'host' || body.role === 'guest')
            return roomPath(body.id) + (body.role === 'host' ? '/host' : '')
    }
    throw new Error('Не удалось определить активную комнату.')
}

export async function loadRoomHistory(path: string, signal: AbortSignal) {
    const body = await roomRequest(path + '/history', 'GET', undefined, signal)
    if (!Array.isArray(body) || !body.every(isRoomItem)) throw new Error('Не удалось прочитать историю комнаты.')
    return body
}

export async function findOrCreateRoom(title: string) {
    const body = await roomRequest('/rooms', 'POST', { title })
    if (!isRecord(body) || typeof body.id !== 'string' || !body.id) throw new Error('Не удалось открыть комнату.')
    return body.id
}
