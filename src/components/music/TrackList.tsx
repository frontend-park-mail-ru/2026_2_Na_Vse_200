import { LoadingSkeleton } from '../ui/LoadingSkeleton.tsx'
import { createElement, useState } from '@navse200/my-react'
import { trackHref } from '../../features/music/catalog.ts'
import { SharePublicLink } from './SharePublicLink.tsx'
import { Icon } from '../ui/Icon.tsx'
import { ArtistCover } from '../artist/ArtistCover.tsx'
import { getArtistName, getTrackCover } from '../../features/music/presentation.ts'
import { favorites } from '../../features/music/favorites.ts'
import type { CatalogStatus, Track, TrackActions } from '../../types/domain.ts'
import './TrackList.scss'

interface Props<T extends Track> {
    trackActions: TrackActions
    albumId?: Track['id']
    artistId?: Track['id']
    linkedTrackId?: Track['id']
    revealLinkedTrack?: boolean
    tracks: T[]
    activeTrack?: { id: Track['id'] }
    onTrackSelect: (track: T) => void
    status?: CatalogStatus
    error?: string
    onRetry?: () => void
    columns?: boolean
    longColumns?: boolean
    label?: string
    onRemove?: (track: T) => void
}

function revealTrack(row: Element | null) {
    if (!row) return
    requestAnimationFrame(() => {
        if (row.isConnected) row.scrollIntoView({ block: 'center' })
    })
}

export function formatDuration(track: Track) {
    const duration = track.duration ?? track.duration_seconds ?? (track.duration_ms ?? 0) / 1000
    if (typeof duration === 'string' && /^\d+:\d{2}$/.test(duration)) return duration
    const seconds = Number(
        typeof duration === 'object' ? (duration.seconds ?? duration.duration_seconds ?? 0) : duration,
    )
    if (!Number.isFinite(seconds) || seconds <= 0) return '—:——'
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}

export function TrackDetails({
    track,
    index,
    active,
    onSelect,
}: {
    track: Track
    index?: number
    active?: boolean
    onSelect?: () => void
}) {
    const className = `track-list__details${index === undefined ? ' track-list__details--unnumbered' : ''}`
    const details = [
        index !== undefined && (
            <span key="index" className="track-list__index">
                {index + 1}
            </span>
        ),
        <ArtistCover key="cover" className="track-list__cover" src={getTrackCover(track)} name="" />,
        <span key="meta" className="track-list__meta">
            <strong>{track.title || 'Без названия'}</strong>
            <small>{getArtistName(track)}</small>
        </span>,
        <span key="duration" className="track-list__duration">
            {formatDuration(track)}
        </span>,
    ]

    return onSelect ? (
        <button
            className={className + ' track-list__select'}
            type="button"
            onClick={onSelect}
            aria-current={active ? 'true' : undefined}
        >
            {details}
        </button>
    ) : (
        <div className={className}>{details}</div>
    )
}

export function TrackLikeButton({ track }: { track: Track }) {
    if (!favorites.hasOwner())
        return (
            <a
                className="track-list__like"
                href="/login?next=/favorites"
                data-link
                aria-label={`Войдите, чтобы добавить в избранное: ${track.title}`}
            >
                <Icon name="heart" size={21} />
            </a>
        )

    const liked = favorites.isLiked(track.id)
    return (
        <button
            className="track-list__like"
            type="button"
            disabled={!favorites.canToggle(track.id)}
            aria-label={`${liked ? 'Убрать из' : 'Добавить в'} избранное: ${track.title}`}
            aria-pressed={liked ? 'true' : 'false'}
            onClick={() => void favorites.toggle(track)}
        >
            <Icon name="heart" size={21} />
        </button>
    )
}

function positionMenu(element: Element | null) {
    if (!(element instanceof HTMLElement)) return
    const container = element.closest('.app-shell__content')
    if (!container || !element.parentElement) return
    const bounds = container.getBoundingClientRect()
    const row = element.parentElement.getBoundingClientRect()
    const above = row.top - bounds.top
    const below = bounds.bottom - row.bottom
    const openUp = below < element.offsetHeight + 4 && above > below
    element.classList.toggle('track-list__menu--above', openUp)
    element.style.maxHeight = `${Math.max(90, (openUp ? above : below) - 4)}px`
}

export function TrackList<T extends Track>({
    trackActions,
    albumId,
    artistId,
    linkedTrackId,
    revealLinkedTrack = false,
    tracks,
    activeTrack,
    onTrackSelect,
    status = 'ready',
    error = '',
    onRetry,
    columns = false,
    longColumns = false,
    label = 'Популярные треки',
    onRemove,
}: Props<T>) {
    const [menuTrack, setMenuTrack] = useState<Track['id'] | null>(null)
    const [menu] = useState({
        element: null as Element | null,
        closeOutside(event: MouseEvent) {
            if (!(event.target instanceof Element) || menu.element?.contains(event.target)) return
            if (menu.element?.parentElement?.contains(event.target.closest('.track-list__more'))) return
            setMenuTrack(null)
        },
        closeOnEscape(event: KeyboardEvent) {
            if (event.key === 'Escape') setMenuTrack(null)
        },
        attach(element: Element | null) {
            menu.element = element
            if (element) {
                positionMenu(element)
                document.addEventListener('click', menu.closeOutside, true)
                document.addEventListener('keydown', menu.closeOnEscape)
            } else {
                document.removeEventListener('click', menu.closeOutside, true)
                document.removeEventListener('keydown', menu.closeOnEscape)
            }
        },
    })
    const runAction = (action: ((track: T) => void) | undefined, track: T) => {
        setMenuTrack(null)
        action?.(track)
    }
    if (status === 'loading') return <LoadingSkeleton label="Загружаем треки" />
    if (status === 'error')
        return (
            <div className="track-list-message" role="alert">
                <span>{error}</span>
                <button type="button" onClick={onRetry}>
                    Попробовать ещё раз
                </button>
            </div>
        )
    if (!tracks.length) return <p className="track-list-message">Пока нет треков.</p>
    return (
        <ol
            className={`track-list${columns ? ' track-list--columns' : ''}${longColumns ? ' track-list--long-columns' : ''}`}
            aria-label={label}
        >
            {tracks.map((track, index) => {
                const linked = linkedTrackId === track.id
                const highlighted = linkedTrackId == null ? activeTrack?.id === track.id : linked
                const sharePath = menuTrack === track.id ? trackHref(track, albumId, artistId) : undefined
                return (
                    <li
                        ref={linked && revealLinkedTrack ? revealTrack : undefined}
                        className={`track-list__item${highlighted ? ' track-list__item--active' : ''}`}
                        key={track.id}
                    >
                        <TrackDetails
                            track={track}
                            index={index}
                            active={highlighted}
                            onSelect={() => onTrackSelect(track)}
                        />
                        <TrackLikeButton track={track} />
                        <button
                            className="track-list__more"
                            type="button"
                            aria-label={`Действия с треком ${track.title}`}
                            aria-expanded={menuTrack === track.id ? 'true' : 'false'}
                            onClick={() => setMenuTrack(menuTrack === track.id ? null : track.id)}
                        >
                            <Icon name="more" size={22} />
                        </button>
                        {menuTrack === track.id && (
                            <div className="track-list__menu" ref={menu.attach}>
                                <button
                                    type="button"
                                    disabled={!trackActions.addToQueue}
                                    onClick={() => runAction(trackActions.addToQueue, track)}
                                >
                                    <Icon name="queueAdd" /> Добавить в очередь
                                </button>
                                <button type="button" onClick={() => runAction(trackActions.addToPlaylist, track)}>
                                    <Icon name="playlistAdd" /> Добавить в плейлист
                                </button>
                                <button type="button" onClick={() => runAction(onTrackSelect, track)}>
                                    <Icon name="play" /> Слушать
                                </button>
                                {sharePath ? (
                                    <SharePublicLink key={sharePath} path={sharePath} copyDirectly />
                                ) : (
                                    <button type="button" disabled title="Для трека нет данных альбома или исполнителя">
                                        Поделиться
                                    </button>
                                )}
                                {onRemove && (
                                    <button type="button" onClick={() => runAction(onRemove, track)}>
                                        <Icon name="trash" /> Убрать из плейлиста
                                    </button>
                                )}
                            </div>
                        )}
                    </li>
                )
            })}
        </ol>
    )
}
