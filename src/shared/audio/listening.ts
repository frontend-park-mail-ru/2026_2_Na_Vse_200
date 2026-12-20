import { saveListeningEvent } from '../../features/musicPortrait/api.ts'
import type { ListeningEvent } from '../../features/musicPortrait/types.ts'
import type { EntityId } from '../../types/domain.ts'
import { randomId } from '../lib/uuid.ts'

interface Playback {
    event: ListeningEvent
    nextReport: number
    sent: number
    pending: number
    queued: boolean
}

const firstReport = 30000
const reportInterval = 15000

/** Учитывает движение аудио между событиями плеера, сохраняя ID до конца воспроизведения. */
export function createListeningTracker(audio: HTMLAudioElement, save = saveListeningEvent) {
    let owner: EntityId | null = null
    let enabled = false
    let request = new AbortController()
    let current: Playback | undefined
    let sample: { time: number; position: number } | undefined
    let playing = false

    const report = (playback: Playback) => {
        const ms = Math.floor(playback.event.listened_ms)
        if (!enabled || ms < firstReport || ms <= Math.max(playback.sent, playback.pending)) return
        if (playback.pending) {
            playback.queued = true
            return
        }
        const session = request
        playback.pending = ms
        const event = { ...playback.event, listened_ms: ms }
        void save(event, AbortSignal.any([session.signal, AbortSignal.timeout(15000)]))
            .then(() => {
                playback.sent = ms
            })
            .catch(() => {})
            .finally(() => {
                playback.pending = 0
                if (playback.queued) {
                    playback.queued = false
                    if (session === request) report(playback)
                }
            })
    }

    const measure = () => {
        const now = { time: performance.now(), position: audio.currentTime }
        if (sample && current && !audio.seeking) {
            const elapsed = now.time - sample.time
            const progress = ((now.position - sample.position) * 1000) / audio.playbackRate
            current.event.listened_ms += Math.max(0, Math.min(elapsed, progress))
            if (current.event.listened_ms >= current.nextReport) {
                current.nextReport =
                    firstReport +
                    (Math.floor((current.event.listened_ms - firstReport) / reportInterval) + 1) * reportInterval
                report(current)
            }
        }
        sample = now
    }

    const start = (trackId?: EntityId) => {
        if (!enabled || trackId === undefined || audio.paused || audio.ended || audio.seeking || audio.readyState < 3)
            return
        if (!current) {
            try {
                current = {
                    event: {
                        playback_id: randomId(),
                        track_id: String(trackId),
                        started_at: new Date().toISOString(),
                        listened_ms: 0,
                    },
                    nextReport: firstReport,
                    sent: 0,
                    pending: 0,
                    queued: false,
                }
            } catch {
                return
            }
        }
        measure()
    }

    const suspend = (flush = false) => {
        if (sample) measure()
        sample = undefined
        if (flush && current) report(current)
    }

    const finish = () => {
        suspend(true)
        current = undefined
        playing = false
    }

    return {
        setSession(user: EntityId | null, ready: boolean, trackId?: EntityId) {
            const nextEnabled = user !== null && ready
            if (owner === user && enabled === nextEnabled) return
            if (owner !== user) current = undefined
            sample = undefined
            request.abort()
            request = new AbortController()
            owner = user
            enabled = nextEnabled
            if (playing) start(trackId)
        },
        playing(trackId?: EntityId) {
            playing = true
            start(trackId)
        },
        update(trackId?: EntityId) {
            if (playing) start(trackId)
        },
        pause() {
            playing = false
            suspend(true)
        },
        waiting() {
            suspend()
        },
        seeking() {
            sample = undefined
        },
        seeked(trackId?: EntityId) {
            if (playing) start(trackId)
        },
        flush() {
            if (sample) measure()
            if (current) report(current)
        },
        finish,
    }
}
