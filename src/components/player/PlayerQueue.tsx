import { createElement } from '@navse200/my-react'
import type { Track } from '../../types/domain.ts'
import type { createPlaybackQueue } from '../../app/playbackQueue.ts'
import { getTrackCover } from '../../features/music/presentation.ts'
import { ArtistCover } from '../artist/ArtistCover.tsx'
import { ArtistLinks } from '../artist/ArtistLinks.tsx'
import { Modal } from '../modal/Modal.tsx'
import { modals } from '../modal/manager.ts'
import { formatDuration } from '../music/TrackList.tsx'
import { Icon } from '../ui/Icon.tsx'
import './Player.scss'

interface Props {
    playback: ReturnType<typeof createPlaybackQueue>
    addedTrack?: Track
}

const reveal = (element: Element | null) => {
    if (!element) return
    requestAnimationFrame(() => {
        if (element.isConnected) element.scrollIntoView({ block: 'nearest' })
    })
}

export function PlayerQueue({ playback, addedTrack }: Props) {
    const { queue, activeIndex, playing } = playback.getQueue()
    const addedIndex = addedTrack ? queue.indexOf(addedTrack) : -1
    const revealIndex = addedIndex >= 0 ? addedIndex : activeIndex
    const select = (index: number) => {
        modals.close()
        playback.selectTrack(index)
    }

    return (
        <Modal
            className="player-queue"
            title={
                <span>
                    Очередь <small className="player-queue__count">{queue.length}</small>
                </span>
            }
            dismissOnBackdrop
        >
            <ol className="player-queue__list" aria-label="Очередь воспроизведения">
                {queue.map((track, index) => {
                    const current = index === activeIndex
                    const added = index === addedIndex
                    const className = current ? 'player-queue__item--current' : added ? 'player-queue__item--added' : ''
                    return (
                        <li
                            key={`${track.id}-${index}`}
                            className={`player-queue__item ${className}`}
                            ref={index === revealIndex ? reveal : undefined}
                        >
                            <button
                                type="button"
                                className="player-queue__select"
                                aria-current={current ? 'true' : undefined}
                                onClick={() => select(index)}
                            >
                                <ArtistCover className="player-queue__cover" src={getTrackCover(track)} name="" />
                                <strong>{track.title || 'Без названия'}</strong>
                                {current && playing && (
                                    <span className="player-queue__playing" aria-label="Сейчас играет" role="img">
                                        <span></span>
                                        <span></span>
                                        <span></span>
                                    </span>
                                )}
                                <span className="player-queue__duration">{formatDuration(track)}</span>
                            </button>
                            <small className="player-queue__artists">
                                <ArtistLinks track={track} />
                            </small>
                            <button
                                type="button"
                                className="player-queue__remove"
                                aria-label={`Убрать из очереди «${track.title || 'Без названия'}»`}
                                title="Убрать из очереди"
                                onClick={() => playback.removeFromQueue(index)}
                            >
                                <Icon name="trash" size={18} />
                            </button>
                        </li>
                    )
                })}
            </ol>
            {addedIndex >= 0 && (
                <p className="player-queue__notice" role="status">
                    «{queue[addedIndex].title}» в очереди
                </p>
            )}
        </Modal>
    )
}
