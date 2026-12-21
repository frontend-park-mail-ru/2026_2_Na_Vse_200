import { API_URL } from '../../config.ts'
import { connectionAvailable } from '../offline/network.ts'
import { createListeningTracker } from './listening.ts'
import type { EntityId } from '../../types/domain.ts'

export interface PlayableTrack {
    id: string | number
}

export interface PlaybackState {
    available: boolean
    playing: boolean
    loading: boolean
    currentTime: number
    duration: number
    volume: number
    muted: boolean
    error: string
}

function getAudioUrl(track?: PlayableTrack): string {
    if (!track || (typeof track.id !== 'string' && typeof track.id !== 'number')) return ''
    if (typeof track.id === 'number' && !Number.isFinite(track.id)) return ''
    const id = String(track.id)
    if (!id.trim()) return ''
    return `${API_URL}/tracks/${encodeURIComponent(id)}/audio`
}

const positionKey = '2une:player:position'
const playbackOwnerKey = '2une:player:owner'

const createPositionSaver = (intervalMs = 500) => {
    let lastSavedAt = -Infinity
    let warnedAboutStorage = false
    let lastTrackId: PlayableTrack['id'] | undefined

    return (trackId: PlayableTrack['id'], currentTime: number, force = false) => {
        const now = performance.now()

        if (!force && trackId === lastTrackId && now - lastSavedAt < intervalMs) {
            return
        }

        if (!Number.isFinite(currentTime) || currentTime < 0) return

        lastSavedAt = now
        lastTrackId = trackId
        try {
            localStorage.setItem(positionKey, JSON.stringify({ trackId, currentTime }))
        } catch (error) {
            if (!warnedAboutStorage) {
                warnedAboutStorage = true
                console.warn('Не удалось сохранить позицию воспроизведения.', error)
            }
        }
    }
}


export function createPlayer(audio: HTMLAudioElement = document.createElement('audio'), persistPosition = true) {
    audio.preload = 'metadata'
    audio.volume = 0.6136
    let source = ''
    let trackId: PlayableTrack['id'] | undefined
    let generation = 0
    let changingSource = false
    let disposed = false
    let onEnded = () => {}
    const listening = createListeningTracker(audio)
    const listeners = new Set<() => void>()
    let state: PlaybackState = {
        available: false,
        playing: false,
        loading: false,
        currentTime: 0,
        duration: 0,
        volume: audio.volume,
        muted: false,
        error: '',
    }
    const emit = () => {
        if (!disposed && !changingSource) for (const listener of listeners) listener()
    }
    const sync = () => {
        if (changingSource || disposed) return
        state = {
            ...state,
            playing: !audio.paused && !audio.ended,
            currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
            duration: Number.isFinite(audio.duration) ? audio.duration : 0,
            volume: audio.volume,
            muted: audio.muted,
        }
        emit()
    }
    const ready = () => {
        state = { ...state, loading: false, error: '' }
        sync()
    }
    const waiting = () => {
        state = {
            ...state,
            loading: true,
            error: connectionAvailable() ? '' : 'Буфер закончился. Подключитесь к интернету для продолжения.',
        }
        sync()
    }
    const failed = () => {
        listening.pause()
        generation++
        state = {
            ...state,
            playing: false,
            loading: false,
            error: connectionAvailable()
                ? 'Не удалось воспроизвести аудио. Проверьте файл или попробуйте ещё раз.'
                : 'Для продолжения воспроизведения подключитесь к интернету.',
        }
        emit()
    }
    const savePosition = persistPosition ? createPositionSaver() : () => {}
    const tabId = Math.random().toString(36).slice(2)

    const applyPosition = (raw: string | null) => {
        if (raw === null || trackId === undefined || !audio.paused || audio.readyState === 0) return
        const saved = JSON.parse(raw)
        if (
            saved?.trackId === trackId &&
            Number.isFinite(saved.currentTime) &&
            saved.currentTime >= 0 &&
            saved.currentTime < audio.duration &&
            Math.abs(audio.currentTime - saved.currentTime) > 0.05
        ) {
            audio.currentTime = saved.currentTime
        }
    }

    const syncTab = (event: StorageEvent) => {
        if (event.key !== playbackOwnerKey && event.key !== positionKey) return
        try {
            if (event.storageArea !== localStorage) return

            if (event.key === playbackOwnerKey) {
                const owner = localStorage.getItem(playbackOwnerKey)
                if (owner && owner !== tabId && (!audio.paused || state.loading)) {
                    generation++
                    audio.pause()
                    state = { ...state, loading: false }
                    sync()
                }
            } else {
                applyPosition(event.newValue)
                sync()
            }
        } catch (error) {
            console.warn('Не удалось синхронизировать плеер между вкладками.', error)
        }
    }
    if (persistPosition) window.addEventListener('storage', syncTab)
    window.addEventListener('pagehide', listening.flush)
    const events: Record<string, () => void> = {
        loadedmetadata: () => {
            if (persistPosition) {
                try {
                    applyPosition(localStorage.getItem(positionKey))
                } catch (error) {
                    console.warn('Не удалось восстановить позицию воспроизведения.', error)
                }
            }

            sync()
        },
        durationchange: sync,
        timeupdate: () => {
            if (!changingSource) listening.update(trackId)
            sync()

            if (trackId !== undefined && !changingSource && !audio.paused) {
                savePosition(trackId, audio.currentTime)
            }
        },
        volumechange: sync,
        play: sync,
        pause: () => {
            if (audio.paused) listening.pause()
            sync()
        },
        playing: () => {
            if (!changingSource) listening.playing(trackId)
            ready()
        },
        canplay: ready,
        waiting: () => {
            listening.waiting()
            waiting()
        },
        stalled: () => {
            if (audio.readyState < 3) listening.waiting()
            waiting()
        },
        seeking: listening.seeking,
        seeked: () => listening.seeked(trackId),
        error: failed,
        ended: () => {
            listening.finish()
            ready()
            onEnded()
        },
    }
    for (const [event, handler] of Object.entries(events)) audio.addEventListener(event, handler)

    return {
        getState: () => state,
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        setOnEnded(listener: () => void) {
            onEnded = listener
        },
        setListeningSession(user: EntityId | null, ready: boolean) {
            listening.setSession(user, ready, trackId)
        },
        setTrack(track?: PlayableTrack, restart = false) {
            const next = getAudioUrl(track)
            if (disposed) return
            if (next === source && trackId === track?.id) {
                if (restart) listening.finish()
                return
            }
            listening.finish()
            changingSource = true
            generation++
            source = next
            trackId = track?.id
            audio.pause()
            if (source) audio.src = source
            else audio.removeAttribute('src')
            audio.load()
            state = {
                ...state,
                available: Boolean(source),
                playing: false,
                loading: false,
                currentTime: 0,
                duration: 0,
                error: '',
            }
            changingSource = false
        },
        async play() {
            if (!source || disposed) return
            if (persistPosition) {
                try {
                    localStorage.setItem(playbackOwnerKey, tabId)
                } catch (error) {
                    console.warn('Не удалось передать воспроизведение этой вкладке.', error)
                }
            }
            const request = ++generation
            state = { ...state, loading: true, error: '' }
            emit()
            try {
                // Reload only after an explicit retry of a failed resource, never on disconnect.
                if (audio.error && connectionAvailable()) audio.load()
                await audio.play()
                if (disposed || request !== generation) return
                ready()
            } catch (error) {
                if (disposed || request !== generation) return
                if (error instanceof DOMException && error.name === 'NotAllowedError') {
                    state = { ...state, loading: false, error: 'Нажмите «Воспроизвести», чтобы начать прослушивание.' }
                    sync()
                } else {
                    failed()
                }
            }
        },
        pause() {
            generation++
            listening.pause()
            audio.pause()

            if (trackId !== undefined && !changingSource) {
                savePosition(trackId, audio.currentTime, true)
            }

            state = { ...state, playing: false, loading: false }
            emit()
        },
        seek(seconds: number) {
            if (!source || !Number.isFinite(seconds) || state.duration <= 0) return
            const target = Math.max(0, Math.min(state.duration, seconds))
            if (!connectionAvailable()) {
                let seekable = false
                for (let index = 0; index < audio.seekable.length; index++) {
                    if (target >= audio.seekable.start(index) && target <= audio.seekable.end(index)) seekable = true
                }
                if (!seekable) {
                    state = { ...state, error: 'Эта часть трека недоступна без интернета.' }
                    emit()
                    return
                }
            }
            try {
                listening.seeking()
                audio.currentTime = target
                if (trackId !== undefined && !changingSource) savePosition(trackId, audio.currentTime, true)
                sync()
            } catch {
                state = { ...state, error: 'Перемотка пока недоступна.' }
                emit()
            }
        },
        setVolume(value: number) {
            if (!Number.isFinite(value)) return
            audio.volume = Math.max(0, Math.min(1, value))
            audio.muted = false
            sync()
        },
        toggleMute() {
            audio.muted = !audio.muted
            sync()
        },
        dispose() {
            listening.finish()
            disposed = true
            generation++
            listeners.clear()
            if (persistPosition) window.removeEventListener('storage', syncTab)
            window.removeEventListener('pagehide', listening.flush)
            for (const [event, handler] of Object.entries(events)) audio.removeEventListener(event, handler)
            audio.pause()
            audio.removeAttribute('src')
            audio.load()
        },
    }
}

export type AudioPlayer = ReturnType<typeof createPlayer>
