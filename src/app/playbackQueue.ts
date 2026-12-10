import type { AudioPlayer } from '../shared/audio/player.ts'
import type { EntityId, Track } from '../types/domain.ts'

export function createPlaybackQueue(player: AudioPlayer, renderCurrent: () => void) {
    let activeTrackId: EntityId | undefined
    let selectedQueue: Track[] | undefined
    let queue: Track[] = []

    const saveTrack = (track: Track) => {
        localStorage.setItem('2une:player:track', JSON.stringify(track))
    }

    const loadTrack = (): Track | undefined => {
        const raw = localStorage.getItem('2une:player:track')

        if (raw === null) return undefined

        try {
            return JSON.parse(raw) as Track
        } catch {
            return undefined
        }
    }

    let selectedTrack: Track | undefined = loadTrack()


    const playFrom = (track: Track, tracks: Track[]) => {
        saveTrack(track)
        selectedTrack = track
        selectedQueue = tracks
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
        selectTrack: (track: Track) => playFrom(track, queue),
        sync(routeQueue: Track[], available: boolean) {
            queue = selectedQueue ?? routeQueue
            const activeTrack = selectedTrack ?? queue.find(track => track.id === activeTrackId)
            if (activeTrack) activeTrackId = activeTrack.id
            player.setTrack(available ? activeTrack : undefined)
            return { queue, activeTrack }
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
