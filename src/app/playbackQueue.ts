import type { AudioPlayer } from '../shared/audio/player.ts'
import type { EntityId, Track } from '../types/domain.ts'

export function createPlaybackQueue(player: AudioPlayer, renderCurrent: () => void) {
    let selectedTrack: Track | undefined
    let activeTrackId: EntityId | undefined
    let selectedQueue: Track[] | undefined
    let queue: Track[] = []

    const playFrom = (track: Track, tracks: Track[]) => {
        selectedTrack = track
        selectedQueue = tracks
        activeTrackId = track.id
        renderCurrent()
        void player.play()
    }

    player.setOnEnded(() => {
        const index = queue.findIndex(track => track.id === activeTrackId)
        if (queue.length > 1) playFrom(queue[(index + 1) % queue.length], queue)
    })

    return {
        playFrom,
        selectTrack: (track: Track) => playFrom(track, queue),
        sync(routeQueue: Track[], available: boolean) {
            queue = selectedQueue ?? routeQueue
            const activeTrack = selectedTrack ?? queue.find(track => track.id === activeTrackId) ?? queue[0]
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
