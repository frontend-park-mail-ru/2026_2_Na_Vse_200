import { isRecord, readApiError, requestJson } from '../../shared/api/request.ts'
import { isCollectionItem, isTrack } from '../music/api.ts'
import type { ListeningEvent, MusicPortrait } from './types.ts'

const isCount = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const unpackTop = (items: unknown, key: 'track' | 'artist') =>
    Array.isArray(items)
        ? items.map(item =>
              isRecord(item) && isRecord(item[key]) ? { ...item[key], play_count: item.play_count } : item,
          )
        : items

function isMusicPortrait(value: unknown): value is MusicPortrait {
    if (!isRecord(value)) return false
    const type = value.listener_type
    return (
        ['period_days', 'listening_ms', 'play_count', 'unique_tracks', 'unique_artists'].every(key =>
            isCount(value[key]),
        ) &&
        (type === null ||
            (isRecord(type) && ['code', 'title', 'description'].every(key => typeof type[key] === 'string'))) &&
        Array.isArray(value.top_tracks) &&
        value.top_tracks.every(track => isRecord(track) && isTrack(track) && isCount(track.play_count)) &&
        Array.isArray(value.top_artists) &&
        value.top_artists.every(artist => isRecord(artist) && isCollectionItem(artist) && isCount(artist.play_count)) &&
        Array.isArray(value.by_weekday) &&
        value.by_weekday.every(
            day =>
                isRecord(day) &&
                typeof day.weekday === 'number' &&
                Number.isInteger(day.weekday) &&
                day.weekday >= 1 &&
                day.weekday <= 7 &&
                isCount(day.listening_ms),
        ) &&
        Array.isArray(value.by_time_of_day) &&
        value.by_time_of_day.every(
            time =>
                isRecord(time) &&
                ['morning', 'day', 'evening', 'night'].includes(String(time.period)) &&
                typeof time.percent === 'number' &&
                time.percent >= 0 &&
                time.percent <= 100,
        )
    )
}

export async function getMusicPortrait(signal: AbortSignal): Promise<MusicPortrait> {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const query = new URLSearchParams({ timezone })
    const { response, body } = await requestJson(`/users/me/music-profile?${query}`, { signal })
    if (response.status === 404) throw new Error('Статистика пока недоступна на сервере.')
    if (!response.ok) throw new Error(readApiError(body).message || 'Не удалось загрузить статистику.')
    const data = isRecord(body)
        ? {
              ...body,
              top_tracks: unpackTop(body.top_tracks, 'track'),
              top_artists: unpackTop(body.top_artists, 'artist'),
          }
        : body
    if (!isMusicPortrait(data)) throw new Error('Сервер вернул статистику в неизвестном формате.')
    return data
}

export async function saveListeningEvent(event: ListeningEvent, signal: AbortSignal) {
    const { response, body } = await requestJson('/listening/events', {
        method: 'POST',
        body: JSON.stringify(event),
        signal,
        keepalive: true,
    })
    if (!response.ok) throw new Error(readApiError(body).message || 'Не удалось сохранить прослушивание.')
}
