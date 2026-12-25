import { isTrack } from '../features/music/api.ts'
import type { AudioPlayer } from '../shared/audio/player.ts'
import type { Track } from '../types/domain.ts'

const trackKey = '2une:player:track'

export function createPlaybackQueue(player: AudioPlayer, renderCurrent: () => void, onSelect: (track?: Track) => void) {
    let activeIndex = -1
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
        if (selectedTrack?.id !== track?.id) {
            selectedQueue = undefined
            activeIndex = -1
        }
        selectedTrack = track
        renderCurrent()
    }
    window.addEventListener('storage', syncTrack)

    const saveSelection = (track?: Track) => {
        try {
            if (track) localStorage.setItem(trackKey, JSON.stringify(track))
            else localStorage.removeItem(trackKey)
        } catch (error) {
            console.warn('Не удалось сохранить выбранный трек.', error)
        }
        onSelect(track)
    }

    const activate = (track: Track | undefined, index: number, play: boolean, repeat: boolean) => {
        selectedTrack = track
        activeIndex = index
        saveSelection(track)
        if (track && repeat) {
            player.setTrack(track, true)
            player.seek(0)
        }
        renderCurrent()
        if (track && play) void player.play()
    }

    const playFrom = (track: Track, tracks: Track[], index = tracks.findIndex(item => item.id === track.id)) => {
        const repeat = tracks === selectedQueue && activeIndex !== index && selectedTrack?.id === track.id
        selectedQueue = tracks
        activate(track, index, true, repeat)
    }

    const selectTrack = (index: number) => {
        const track = queue[index]
        if (track) playFrom(track, queue, index)
    }

    const removeFromQueue = (index: number, finished = false) => {
        if (!queue[index]) return
        queue = queue.filter((_, position) => position !== index)
        selectedQueue = queue
        if (index !== activeIndex) {
            if (index < activeIndex) activeIndex--
            renderCurrent()
            return
        }

        const { playing, loading } = player.getState()
        const nextIndex = queue.length ? index % queue.length : -1
        const next = queue[nextIndex]
        activate(next, nextIndex, finished || playing || loading, next?.id === selectedTrack?.id)
    }

    player.setOnEnded(() => {
        if (player.getState().available) removeFromQueue(activeIndex, true)
    })

    const reset = () => {
        selectedTrack = undefined
        activeIndex = -1
        selectedQueue = undefined
        queue = []
    }

    return {
        playFrom,
        selectTrack,
        removeFromQueue,
        getQueue: () => ({ queue, activeIndex, playing: player.getState().playing }),
        addToQueue(track: Track) {
            if (!selectedTrack) {
                selectedTrack = track
                activeIndex = 0
                queue = []
            }
            const added = { ...track }
            queue = [...queue, added]
            selectedQueue = queue
            return added
        },
        prepare(track: Track, tracks: Track[]) {
            const { playing, loading } = player.getState()
            if (playing || loading) return
            selectedTrack = track
            activeIndex = tracks.findIndex(item => item.id === track.id)
            selectedQueue = tracks
        },
        sync(routeQueue: Track[], available: boolean) {
            queue = selectedQueue ?? routeQueue
            const id = selectedTrack?.id
            if (selectedTrack && queue[activeIndex]?.id !== id) {
                activeIndex = queue.findIndex(item => item.id === id)
                if (activeIndex === -1) {
                    queue = [selectedTrack, ...queue]
                    activeIndex = 0
                }
            }
            player.setTrack(available ? selectedTrack : undefined)
            return { queue, activeIndex, activeTrack: selectedTrack }
        },
        dispose() {
            window.removeEventListener('storage', syncTrack)
        },
        reset,
    }
}
