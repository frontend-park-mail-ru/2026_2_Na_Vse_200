import type { createMusicPortrait } from '../features/musicPortrait/controller.ts'
import type { MusicPortrait } from '../features/musicPortrait/types.ts'
import type { Track } from '../types/domain.ts'

export interface MusicPortraitPageProps {
    state: ReturnType<ReturnType<typeof createMusicPortrait>['getState']>
    onRetry: () => void
    activeTrack?: Track
    onPlay: (track: Track, tracks: Track[]) => void
}

export interface PortraitContentProps extends Pick<MusicPortraitPageProps, 'activeTrack' | 'onPlay'> {
    data: MusicPortrait
}
