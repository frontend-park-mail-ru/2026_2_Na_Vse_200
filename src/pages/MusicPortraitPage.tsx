import { createElement } from '@navse200/my-react'
import { ArtistCover } from '../components/artist/ArtistCover.tsx'
import { ArtistLinks } from '../components/artist/ArtistLinks.tsx'
import { CatalogCover } from '../components/music/CatalogCover.tsx'
import { Icon } from '../components/ui/Icon.tsx'
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { artistHref } from '../features/artist/route.ts'
import { getTrackCover } from '../features/music/presentation.ts'
import type { TimePeriod } from '../features/musicPortrait/types.ts'
import type { MusicPortraitPageProps, PortraitContentProps } from './MusicPortraitPage.types.ts'
import './MusicPortraitPage.scss'

const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
const shortDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const periods: { key: TimePeriod; label: string; icon: string }[] = [
    { key: 'morning', label: 'Утро', icon: '☀' },
    { key: 'day', label: 'День', icon: '☼' },
    { key: 'evening', label: 'Вечер', icon: '◐' },
    { key: 'night', label: 'Ночь', icon: '☾' },
]

const formatNumber = (value: number) => value.toLocaleString('ru-RU')
const minutes = (ms: number) => Math.floor(ms / 60000)
const formatTime = (ms: number) => {
    const total = minutes(ms)
    if (total === 0 && ms > 0) return '< 1 мин'
    return total >= 60 ? `${Math.floor(total / 60)} ч ${total % 60} мин` : `${total} мин`
}

const listenerArtPositions = new Map([
    ['night_listener', '0% 0%'],
    ['repeat_listener', '50% 0%'],
    ['loyal_fan', '100% 0%'],
    ['morning_listener', '0% 50%'],
    ['evening_listener', '50% 50%'],
    ['weekend_listener', '100% 50%'],
    ['marathon_listener', '0% 100%'],
    ['explorer', '50% 100%'],
    ['balanced_listener', '100% 100%'],
])

const PortraitContent = ({ data, activeTrack, onPlay }: PortraitContentProps) => {
    const { listener_type: type } = data
    const artPosition = type ? listenerArtPositions.get(type.code) : undefined
    const stats = [
        { label: 'Время с музыкой', value: formatTime(data.listening_ms) },
        { label: 'Прослушивания', value: formatNumber(data.play_count) },
        { label: 'Разных треков', value: formatNumber(data.unique_tracks) },
        { label: 'Исполнителей', value: formatNumber(data.unique_artists) },
    ]
    const days = weekdays.map((label, index) => ({
        label,
        short: shortDays[index],
        ms: data.by_weekday.find(day => day.weekday === index + 1)?.listening_ms ?? 0,
    }))
    const maxDay = Math.max(...days.map(day => day.ms))
    const activeDay = maxDay > 0 ? days.find(day => day.ms === maxDay)?.label : undefined
    const times = periods.map(period => ({
        ...period,
        percent: data.by_time_of_day.find(time => time.period === period.key)?.percent ?? 0,
    }))
    const maxPeriod = Math.max(...times.map(time => time.percent))
    const favoriteTime = maxPeriod > 0 ? times.find(time => time.percent === maxPeriod)?.label : undefined
    const topTracks = data.top_tracks.slice(0, 5)

    return (
        <div className="music-portrait__body">
            <section className="music-portrait__hero">
                <div className="music-portrait__hero-copy">
                    <p className="music-portrait__eyebrow">Твой тип слушателя</p>
                    <h2>{type?.title ?? 'Твой портрет формируется'}</h2>
                    <p>{type?.description ?? 'Пока недостаточно прослушиваний для определения музыкального типа.'}</p>
                </div>
                <div className="music-portrait__hero-art" aria-hidden="true">
                    {artPosition ? (
                        <span className="music-portrait__type-image" style={{ backgroundPosition: artPosition }} />
                    ) : (
                        <Icon name="music" size={66} />
                    )}
                </div>
            </section>
            <div className="music-portrait__stats">
                {stats.map(stat => (
                    <article className="music-portrait__stat" key={stat.label}>
                        <p>{stat.label}</p>
                        <strong>{stat.value}</strong>
                    </article>
                ))}
            </div>
            <section className="music-portrait__panel">
                <h2>Когда ты слушаешь</h2>
                <p className="music-portrait__muted">Время прослушивания по дням недели, мин</p>
                <div className="music-portrait__chart">
                    {days.map(day => (
                        <div
                            className="music-portrait__column"
                            key={day.short}
                            aria-label={`${day.label}: ${formatTime(day.ms)}`}
                        >
                            <span className="music-portrait__chart-value">
                                {formatNumber(Math.round(day.ms / 6000) / 10)}
                            </span>
                            <div className="music-portrait__bar-slot">
                                <span
                                    className="music-portrait__bar"
                                    style={{ height: `${maxDay ? (day.ms / maxDay) * 100 : 0}%` }}
                                />
                            </div>
                            <span>{day.short}</span>
                        </div>
                    ))}
                </div>
                <div className="music-portrait__highlights">
                    <div>
                        <small>Самый активный день</small>
                        <strong>{activeDay ?? '—'}</strong>
                    </div>
                    <div>
                        <small>Любимое время суток</small>
                        <strong>{favoriteTime ?? '—'}</strong>
                    </div>
                </div>
            </section>
            <div className="music-portrait__tops">
                <section className="music-portrait__panel">
                    <h2>Топ-5 исполнителей</h2>
                    {data.top_artists.length ? (
                        <ol className="music-portrait__list">
                            {data.top_artists.slice(0, 5).map((artist, index) => (
                                <li className="music-portrait__item" key={artist.id}>
                                    <span className="music-portrait__rank">{index + 1}</span>
                                    <a className="music-portrait__artist" href={artistHref(artist.id)} data-link>
                                        <ArtistCover
                                            className="music-portrait__artist-cover"
                                            src={artist.image_url ?? artist.cover_url ?? null}
                                            name=""
                                        />
                                        <strong>{artist.name ?? artist.title ?? 'Исполнитель'}</strong>
                                    </a>
                                    <span className="music-portrait__count">{formatNumber(artist.play_count)}</span>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="music-portrait__muted">Пока нет исполнителей.</p>
                    )}
                </section>
                <section className="music-portrait__panel">
                    <h2>Топ-5 треков</h2>
                    {topTracks.length ? (
                        <ol className="music-portrait__list">
                            {topTracks.map((track, index) => {
                                const play = () => onPlay(track, topTracks)
                                const active = activeTrack?.id === track.id
                                return (
                                    <li className="music-portrait__item music-portrait__item--track" key={track.id}>
                                        <span className="music-portrait__rank">{index + 1}</span>
                                        <CatalogCover src={getTrackCover(track)} />
                                        <div className="music-portrait__track">
                                            <button
                                                className="music-portrait__track-select"
                                                type="button"
                                                onClick={play}
                                                aria-current={active ? 'true' : undefined}
                                                aria-label={`Слушать: ${track.title ?? 'Без названия'}`}
                                            >
                                                {track.title ?? 'Без названия'}
                                            </button>
                                            <small>
                                                <ArtistLinks track={track} />
                                            </small>
                                        </div>
                                        <span className="music-portrait__count">{formatNumber(track.play_count)}</span>
                                    </li>
                                )
                            })}
                        </ol>
                    ) : (
                        <p className="music-portrait__muted">Пока нет треков.</p>
                    )}
                </section>
            </div>
            <section className="music-portrait__panel">
                <h2>Любимое время суток</h2>
                <div className="music-portrait__periods">
                    {times.map(time => (
                        <div className="music-portrait__period" key={time.key}>
                            <span className="music-portrait__period-label">
                                <span aria-hidden="true">{time.icon}</span> {time.label}
                            </span>
                            <span className="music-portrait__period-track" aria-hidden="true">
                                <span style={{ width: `${time.percent}%` }} />
                            </span>
                            <strong>{formatNumber(time.percent)}%</strong>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    )
}

export const MusicPortraitPage = ({ state, onRetry, activeTrack, onPlay }: MusicPortraitPageProps) => (
    <section className="music-portrait" aria-labelledby="music-portrait-title">
        <a className="music-portrait__back" href="/profile" data-link>
            ← Профиль
        </a>
        <header className="music-portrait__header">
            <div>
                <h1 id="music-portrait-title">Мой музыкальный портрет</h1>
                <p>Твои привычки и статистика прослушиваний</p>
            </div>
            <span className="music-portrait__period-badge">Последние 30 дней</span>
        </header>
        {state.status === 'loading' || state.status === 'idle' ? (
            <LoadingSkeleton label="Загрузка статистики" rows={5} />
        ) : state.status === 'error' ? (
            <div className="music-portrait__panel" role="alert">
                <p>{state.error}</p>
                <button className="music-portrait__copy" type="button" onClick={onRetry}>
                    Повторить
                </button>
            </div>
        ) : state.data?.play_count ? (
            <PortraitContent data={state.data} activeTrack={activeTrack} onPlay={onPlay} key={state.owner ?? ''} />
        ) : (
            <div className="music-portrait__panel music-portrait__empty">
                <Icon name="music" size={42} />
                <h2>Пока нет прослушиваний</h2>
                <p>Послушай любимые треки, чтобы появился твой музыкальный портрет.</p>
                <a className="music-portrait__copy" href="/" data-link>
                    К музыке
                </a>
            </div>
        )}
    </section>
)
