import { API_URL } from '../../config.ts'
import { isRecord } from '../../shared/api/request.ts'
import { isSnapshot, RoomError, type RoomSnapshot } from './api.ts'

export type RoomCommand =
    | { action: 'ping' | 'leave' | 'close' }
    | { action: 'control'; control: Record<string, unknown> }
    | { action: 'add'; item: string; track: string }
    | { action: 'remove'; item: string }
    | { action: 'rename'; title: string }

export function openRoomSocket(
    path: string,
    host: boolean,
    onSnapshot: (room: RoomSnapshot) => void,
    onError: (error: RoomError) => void,
    onClose: () => void,
) {
    const url = new URL(API_URL + path + '/socket', window.location.origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.searchParams.set('role', host ? 'host' : 'guest')
    const socket = new WebSocket(url)
    const unavailable = () => new Error('Связь с комнатой потеряна.')
    const pending = new Map<
        number,
        { resolve: (room?: RoomSnapshot) => void; reject: (error: Error) => void; timer: number }
    >()
    // A closing handshake can stall when the network disappears. Release callers immediately.
    let finished = false
    const disconnect = () => {
        if (finished) return
        finished = true
        window.clearTimeout(opening)
        socket.onmessage = null
        socket.onclose = null
        for (const entry of pending.values()) {
            window.clearTimeout(entry.timer)
            entry.reject(unavailable())
        }
        pending.clear()
        socket.close()
        onClose()
    }
    const opening = window.setTimeout(disconnect, 8000)
    let requestId = 0

    socket.onmessage = event => {
        let frame: unknown
        try {
            frame = JSON.parse(String(event.data))
        } catch {
            disconnect()
            return
        }
        if (!isRecord(frame)) {
            disconnect()
            return
        }
        const room = frame.room
        if (room !== undefined && !isSnapshot(room)) {
            disconnect()
            return
        }
        window.clearTimeout(opening)
        const error = frame.error
        const problem =
            isRecord(error) &&
            typeof error.message === 'string' &&
            typeof error.code === 'string' &&
            typeof error.status === 'number'
                ? new RoomError(error.message, error.code, error.status)
                : undefined
        if (typeof frame.request_id === 'number') {
            const entry = pending.get(frame.request_id)
            if (!entry) return
            pending.delete(frame.request_id)
            window.clearTimeout(entry.timer)
            if (problem) entry.reject(problem)
            else entry.resolve(room)
        } else if (problem) {
            onError(problem)
        } else if (room) {
            onSnapshot(room)
        } else disconnect()
    }

    socket.onclose = disconnect
    socket.onerror = disconnect

    return {
        close: disconnect,
        send(command: RoomCommand) {
            return new Promise<RoomSnapshot | undefined>((resolve, reject) => {
                if (finished || socket.readyState !== WebSocket.OPEN) {
                    reject(unavailable())
                    return
                }
                const id = ++requestId
                const timer = window.setTimeout(disconnect, 8000)
                pending.set(id, { resolve, reject, timer })
                try {
                    socket.send(JSON.stringify({ ...command, request_id: id }))
                } catch {
                    disconnect()
                }
            })
        },
    }
}
