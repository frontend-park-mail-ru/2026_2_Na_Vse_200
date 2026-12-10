import { createElement, useState } from '@navse200/my-react'
import { Icon } from '../ui/Icon.tsx'
import { getTrackCover } from '../../features/music/presentation.ts'
import { ArtistLinks } from '../artist/ArtistLinks.tsx'
import { favorites } from '../../features/music/favorites.ts'
import type { Track } from '../../types/domain.ts'
import previousIcon from '../../assets/artist/figma/previous.svg'
import nextIcon from '../../assets/artist/figma/next.svg'
import pauseIcon from '../../assets/artist/figma/pause.svg'
import dislikeIcon from '../../assets/artist/figma/dislike.svg'
import volumeIcon from '../../assets/artist/figma/volume-exact.svg'
import './Player.scss'
import type { AudioPlayer, PlaybackState } from '../../shared/audio/player.ts'
import { API_ORIGIN } from '../../config.ts'

interface Props {
    player?: AudioPlayer
    className?: string
    queueOpen?: boolean
    onQueueToggle?: () => void
    onQueueClose?: () => void
    track?: Track
    tracks?: Track[]
    onTrackSelect?: (track: Track) => void
}

function formatTime(seconds: number) {
    const total = Math.max(0, Math.floor(seconds))
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function PlayerTimeline({ playback, player }: { playback: PlaybackState; player?: AudioPlayer }) {
    const { duration, currentTime, available } = playback
    const progress = duration > 0 ? (currentTime / duration) * 100 : 0

    return (
        <div className="player__timeline">
            <span className="player__time" aria-label="Прошло времени">
                {formatTime(currentTime)}
            </span>
            <input
                className="player__seek"
                type="range"
                min="0"
                max="100"
                step="0.1"
                value={progress}
                disabled={!available || duration <= 0}
                aria-label="Позиция воспроизведения"
                style={{
                    backgroundImage: `linear-gradient(to right, var(--color-slider-fill) ${progress}%, var(--color-seek-track) ${progress}%)`,
                }}
                onInput={(event: Event) =>
                    player?.seek((Number((event.currentTarget as HTMLInputElement).value) / 100) * duration)
                }
            />
            <span className="player__time">{formatTime(duration)}</span>
        </div>
    )
}

export function Player({
    player,
    className = '',
    track,
    tracks = [],
    onTrackSelect = () => {},
    queueOpen = false,
    onQueueToggle,
    onQueueClose,
}: Props) {
    const playback = player?.getState() ?? {
        available: false,
        playing: false,
        loading: false,
        currentTime: 0,
        duration: 0,
        volume: 0.6136,
        muted: false,
        error: '',
    }
    const { playing: isPlaying, muted } = playback
    const volume = muted ? 0 : Math.round(playback.volume * 10000) / 100
    const [failedCover, setFailedCover] = useState('')
    const [dislikedTracks, setDislikedTracks] = useState<Record<string, boolean>>({})
    const rawCover = getTrackCover(track)
    const cover = rawCover.startsWith('/') ? API_ORIGIN.replace(/\/$/, '') + rawCover : rawCover
    const guest = !favorites.hasOwner()
    const isLiked = track ? favorites.isLiked(track.id) : false
    const isDisliked = track ? !isLiked && Boolean(dislikedTracks[track.id]) : false

    const selectAdjacent = (offset: number) => {
        if (!tracks.length) return
        const index = tracks.findIndex(item => item.id === track?.id)
        onTrackSelect(tracks[(Math.max(0, index) + offset + tracks.length) % tracks.length])
    }

    const toggleLike = () => {
        if (!track) return
        void favorites.toggle(track)
        if (!isLiked) setDislikedTracks(previous => ({ ...previous, [track.id]: false }))
    }

    const toggleDislike = () => {
        if (!track) return
        setDislikedTracks(previous => ({ ...previous, [track.id]: !isDisliked }))
        if (!isDisliked && isLiked) void favorites.toggle(track)
    }

    const skipButton = (direction: 'previous' | 'next') => {
        const previous = direction === 'previous'
        const select = () => selectAdjacent(previous ? -1 : 1)
        return (
            <button
                className={`player__button player__control player__control--${direction}`}
                type="button"
                aria-label={previous ? 'Предыдущий трек' : 'Следующий трек'}
                disabled={!track}
                onClick={select}
            >
                <img
                    className={`player__image player__control-image player__control-image--${direction}`}
                    src={previous ? previousIcon : nextIcon}
                    alt=""
                />
            </button>
        )
    }

    return (
        <footer className={`player ${className}`} aria-label="Музыкальный плеер">
            <div className="player__body">
                <div className="player__left">
                    <div className="player__track">
                        <span className="player__cover">
                            {cover && failedCover !== cover ? (
                                <img
                                    className="player__image player__cover-image"
                                    src={cover}
                                    alt=""
                                    onError={() => setFailedCover(cover)}
                                />
                            ) : (
                                <Icon name="music" size={22} label={undefined} />
                            )}
                        </span>
                        <span className="player__track-copy">
                            <strong className="player__title">{track?.title || 'Выберите трек'}</strong>
                            <small className="player__artists">
                                {track ? <ArtistLinks track={track} /> : 'Популярные треки'}
                            </small>
                        </span>
                    </div>
                </div>
                <div className="player__center">
                    <div className="player__controls">
                        {skipButton('previous')}
                        <button
                            className="player__button player__control player__control--play"
                            type="button"
                            aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
                            disabled={!playback.available}
                            onClick={() => (isPlaying || playback.loading ? player?.pause() : void player?.play())}
                        >
                            {isPlaying ? (
                                <img className="player__image player__pause-image" src={pauseIcon} alt="" />
                            ) : (
                                <Icon className="player__play-icon" name="play" size={30} label={undefined} />
                            )}
                        </button>
                        {skipButton('next')}
                    </div>
                    <div className="player__progress">
                        {guest && track ? (
                            <a
                                className="player__button player__tool player__dislike"
                                href="/login"
                                data-link
                                aria-label="Войдите, чтобы отметить трек как не понравившийся"
                            >
                                <img className="player__image player__reaction-image" src={dislikeIcon} alt="" />
                            </a>
                        ) : (
                            <button
                                className={`player__button player__tool player__dislike${isDisliked ? ' player__dislike--active' : ''}`}
                                type="button"
                                aria-label="Не нравится"
                                aria-pressed={isDisliked ? 'true' : 'false'}
                                disabled={!track}
                                onClick={toggleDislike}
                            >
                                <img className="player__image player__reaction-image" src={dislikeIcon} alt="" />
                            </button>
                        )}
                        <PlayerTimeline playback={playback} player={player} />
                        {guest && track ? (
                            <a
                                className="player__button player__like"
                                href="/login?next=/favorites"
                                data-link
                                aria-label="Войдите, чтобы добавить трек в избранное"
                            >
                                <Icon name="heart" className="player__reaction-image" />
                            </a>
                        ) : (
                            <button
                                className="player__button player__like"
                                type="button"
                                aria-label={isLiked ? 'Убрать трек из избранного' : 'Добавить трек в избранное'}
                                aria-pressed={isLiked ? 'true' : 'false'}
                                disabled={!track || !favorites.canToggle(track.id)}
                                onClick={toggleLike}
                            >
                                <Icon name="heart" className="player__reaction-image" />
                            </button>
                        )}
                    </div>
                </div>
                <div className="player__extra">
                    <button
                        className={`player__button player__queue-button${queueOpen ? ' player__queue-button--open' : ''}`}
                        type="button"
                        aria-label="Открыть очередь"
                        aria-expanded={track && queueOpen ? 'true' : 'false'}
                        aria-controls="player-queue"
                        disabled={!track}
                        onClick={onQueueToggle}
                    >
                        <Icon className="player__queue-icon" name="queue" size={30} label={undefined} />
                    </button>
                    <div className="player__volume-control">
                        <button
                            className={`player__button player__mute${muted ? ' player__mute--active' : ''}`}
                            type="button"
                            aria-label={muted ? 'Включить звук' : 'Выключить звук'}
                            aria-pressed={muted ? 'true' : 'false'}
                            disabled={!track}
                            onClick={() => player?.toggleMute()}
                        >
                            <img className="player__image player__volume-image" src={volumeIcon} alt="" />
                        </button>
                        <input
                            className="player__volume"
                            type="range"
                            min="0"
                            max="100"
                            step="0.01"
                            value={volume}
                            aria-label="Громкость"
                            disabled={!track}
                            onInput={(event: Event) =>
                                player?.setVolume(Number((event.currentTarget as HTMLInputElement).value) / 100)
                            }
                            style={{
                                backgroundImage: `linear-gradient(to right, var(--color-slider-fill) ${volume}%, var(--color-white) ${volume}%)`,
                            }}
                        />
                    </div>
                </div>
                {track && queueOpen && (
                    <section
                        className="player__panel player__queue-panel"
                        id="player-queue"
                        aria-label="Очередь воспроизведения"
                    >
                        <h2 className="player__panel-title">Очередь</h2>
                        {tracks.length ? (
                            <ol className="player__queue-list">
                                {tracks.map(item => (
                                    <li key={item.id}>
                                        <button
                                            className={`player__button player__queue-track${item.id === track?.id ? ' player__queue-track--current' : ''}`}
                                            type="button"
                                            aria-current={item.id === track?.id ? 'true' : undefined}
                                            onClick={() => {
                                                onTrackSelect(item)
                                                onQueueClose?.()
                                            }}
                                        >
                                            {item.title || 'Без названия'}
                                        </button>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p>Очередь пока пуста.</p>
                        )}
                    </section>
                )}
            </div>
        </footer>
    )
}
