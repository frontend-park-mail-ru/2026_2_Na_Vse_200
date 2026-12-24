import type { Child } from '@navse200/my-react'
import type { AudioPlayer } from '../../shared/audio/player.ts'
import type { User, Track } from '../../types/domain.ts'
import type { PlaylistCard } from '../../features/music/playlists.ts'
import type { createSession } from '../../app/session.ts'
import type { RoomPlayerOptions } from '../player/Player.tsx'

export interface AppLayoutProps {
    session: ReturnType<typeof createSession>
    user: User | null
    player: AudioPlayer
    route: string
    queueLength: number
    activeIndex: number
    activeTrack?: Track
    roomPlayer?: { track?: Track; options: RoomPlayerOptions }
    onTrackSelect: (index: number) => void
    onQueueOpen: () => void
    sessionError: string
    playlists: PlaylistCard[]
    favoriteCount: number
    playlistId?: string
    onCreatePlaylist?: () => void
    children?: Child
}
