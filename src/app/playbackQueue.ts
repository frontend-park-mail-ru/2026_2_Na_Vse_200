import { isTrack } from '../features/music/api.ts'
import type { AudioPlayer } from '../shared/audio/player.ts'
import type { EntityId, Track } from '../types/domain.ts'

const trackKey = '2une:player:track'

export function createPlaybackQueue(player: AudioPlayer, renderCurrent: () => void, onSelect: (track: Track) => void) {
    let activeTrackId: EntityId | undefined
    let selectedQueue: Track[] | undefined
    let queue: Track[] = []

    const parseTrack = (raw: string | null): Track | undefined => {
        if (raw === null) return undefined

        try {
            const value: unknown = JSON.parse(raw)
            return isTrack(value) ? value : undefined
        } catch {
            return undefined
        }
    }

    const loadTrack = () => {
        try {
            return parseTrack(localStorage.getItem(trackKey))
        } catch {
            return undefined
        }
    }

    let selectedTrack = loadTrack()

    const syncTrack = (event: StorageEvent) => {
        if (event.key !== trackKey || event.storageArea !== localStorage) return
        const track = parseTrack(event.newValue)
        if (!track && event.newValue !== null) return
        if (selectedTrack?.id !== track?.id) selectedQueue = undefined
        selectedTrack = track
        activeTrackId = track?.id
        renderCurrent()
    }
    window.addEventListener('storage', syncTrack)

    const playFrom = (track: Track, tracks: Track[]) => {
        try {
            localStorage.setItem(trackKey, JSON.stringify(track))
        } catch (error) {
            console.warn('Не удалось сохранить выбранный трек.', error)
        }
        selectedTrack = track
        selectedQueue = tracks
        onSelect(track)
        activeTrackId = track.id
        renderCurrent()
        void player.play()
    }

    player.setOnEnded(() => {
        const index = queue.findIndex(track => track.id === activeTrackId)
        if (index >= 0 && queue.length > 1) playFrom(queue[(index + 1) % queue.length], queue)
    })

    return {
        playFrom,
        prepare(track: Track, tracks: Track[]) {
            const { playing, loading } = player.getState()
            if (playing || loading) return
            selectedTrack = track
            activeTrackId = track.id
            selectedQueue = tracks
        },
        selectTrack: (track: Track) => playFrom(track, queue),
        sync(routeQueue: Track[], available: boolean) {
            queue = selectedQueue ?? routeQueue
            const activeTrack = selectedTrack ?? queue.find(track => track.id === activeTrackId)
            if (activeTrack) activeTrackId = activeTrack.id
            player.setTrack(available ? activeTrack : undefined)
            return { queue, activeTrack }
        },
        dispose() {
            window.removeEventListener('storage', syncTrack)
        },
        clearSelectedTrack() {
            selectedTrack = undefined
        },
        reset() {
            selectedTrack = undefined
            activeTrackId = undefined
            selectedQueue = undefined
        },
    }
}
