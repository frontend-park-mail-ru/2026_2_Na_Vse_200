/** Domain data accepted by the UI. API boundaries validate external JSON. */
export type EntityId = string | number
export interface TrackArtist {
    id?: EntityId
    name?: string
}
export interface CollectionItem {
    id: EntityId
    name?: string
    title?: string
    image_url?: string | null
    cover_url?: string | null
    artists?: (string | TrackArtist)[]
}
export interface Track {
    id: EntityId
    title?: string
    artists?: (string | TrackArtist)[]
    artist?: string | TrackArtist
    artist_name?: string
    cover_url?: string | null
    cover?: string
    image_url?: string | null
    album_id?: EntityId | null
    album?: { id?: EntityId; cover_url?: string | null }
    duration?: number | string | { seconds?: number; duration_seconds?: number }
    duration_seconds?: number
    duration_ms?: number
    is_liked?: boolean
    liked?: boolean
}
export interface Catalog {
    tracks: Track[]
    artists: CollectionItem[]
    albums: CollectionItem[]
}
export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error'
export interface User {
    id: EntityId
    display_name: string
    email?: string
    email_verified?: boolean
    emailNotice?: string
    avatar_url?: string | null
}
export type FieldErrors = Partial<Record<string, string>>
export interface FormState {
    errors: FieldErrors
    message: string
    pending: boolean
}
export interface TrackActions {
    addToQueue?: (track: Track) => void
    addToPlaylist: (track: Track) => void
}
export interface HomePageProps {
    trackActions: TrackActions
    tracks?: Track[]
    artists?: CollectionItem[]
    albums?: CollectionItem[]
    linkedTrackId?: Track['id']
    revealLinkedTrack?: boolean
    activeTrack?: Track
    onTrackSelect?: (track: Track) => void
    tracksStatus?: CatalogStatus
    tracksError?: string
    onTracksRetry?: () => void
}
