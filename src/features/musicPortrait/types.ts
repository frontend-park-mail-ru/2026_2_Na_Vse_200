import type { CollectionItem, Track } from '../../types/domain.ts'

export interface ListeningEvent {
    playback_id: string
    track_id: string
    started_at: string
    listened_ms: number
}

export type TimePeriod = 'morning' | 'day' | 'evening' | 'night'

export interface MusicPortrait {
    period_days: number
    listening_ms: number
    play_count: number
    unique_tracks: number
    unique_artists: number
    listener_type: {
        code: string
        title: string
        description: string
    } | null
    top_tracks: (Track & { play_count: number })[]
    top_artists: (CollectionItem & { play_count: number })[]
    by_weekday: { weekday: number; listening_ms: number }[]
    by_time_of_day: { period: TimePeriod; percent: number }[]
}
