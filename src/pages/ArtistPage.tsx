import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { createElement, useState } from '@navse200/my-react'
import chevronSmall from '../assets/artist/figma/chevron-small.svg'
import playIcon from '../assets/artist/figma/listen-play.svg'
import { ArtistCover } from '../components/artist/ArtistCover.tsx'
import { TrackList } from '../components/music/TrackList.tsx'
import { ArtistAlbums } from '../components/artist/ArtistAlbums.tsx'
import type { ArtistPageProps } from '../features/artist/types.ts'
import { SharePublicLink } from '../components/music/SharePublicLink.tsx'
import { artistHref } from '../features/artist/route.ts'
import './ArtistPage.scss'

const trackPreviewSize = 5
const albumPreviewSize = 3

export function ArtistPage({
    artist,
    artistId,
    linkedTrackId,
    revealLinkedTrack,
    trackId,
    activeTrack,
    trackActions,
    onTrackSelect,
    tracksStatus,
    tracksError,
    onTracksRetry,
    offline = false,
}: ArtistPageProps) {
    const [expanded, setExpanded] = useState<boolean | undefined>(undefined)
    const [allAlbums, setAllAlbums] = useState(false)

    if (tracksStatus === 'loading' || tracksStatus === 'error') {
        return (
            <section className="artist-page artist-page--empty" aria-live="polite">
                {tracksStatus === 'loading' ? (
                    <LoadingSkeleton label="Загружаем исполнителя" />
                ) : (
                    <div role="alert">
                        <p>{tracksError}</p>
                        <button type="button" onClick={onTracksRetry}>
                            Попробовать ещё раз
                        </button>
                    </div>
                )}
            </section>
        )
    }

    if (!artist || artistId !== artist.id) {
        return (
            <section className="artist-page artist-page--empty">
                <h1>{offline ? 'Этот исполнитель ещё не сохранён для оффлайна' : 'Исполнитель не найден'}</h1>
                <a className="artist-page__home-link" href="/" data-link>
                    На главную
                </a>
            </section>
        )
    }

    const allTracks = expanded ?? artist.tracks.findIndex(track => track.id === linkedTrackId) >= trackPreviewSize
    const tracks = allTracks ? artist.tracks : artist.tracks.slice(0, trackPreviewSize)
    const albums = allAlbums ? artist.albums : artist.albums.slice(0, albumPreviewSize)

    return (
        <div className="artist-page">
            <header className="artist-page__hero">
                <ArtistCover src={artist.image_url} name={artist.name} className="artist-page__photo" />
                <div className="artist-page__intro">
                    <p className="artist-page__kind">Исполнитель</p>
                    <h1 className="artist-page__title">{artist.name}</h1>
                    {artist.monthly_listeners !== undefined && (
                        <p className="artist-page__listeners">
                            {artist.monthly_listeners.toLocaleString('ru-RU')} слушателей в месяц
                        </p>
                    )}
                    <div className="artist-page__actions">
                        <button
                            className="catalog-button artist-page__listen"
                            type="button"
                            disabled={!artist.tracks.length}
                            onClick={() => onTrackSelect(artist.tracks[0])}
                        >
                            <img className="artist-page__listen-icon" src={playIcon} alt="" />
                            Слушать
                        </button>
                        <SharePublicLink key={artistId} path={artistHref(artistId)} title="Поделиться исполнителем" />
                    </div>
                </div>
            </header>
            <div className="artist-page__columns">
                <section className="artist-page__tracks" aria-labelledby="artist-tracks-title">
                    <h2 className="artist-page__section-title" id="artist-tracks-title">
                        Популярные треки
                    </h2>
                    {trackId && linkedTrackId == null && <p role="status">Трек из ссылки недоступен.</p>}
                    <TrackList
                        artistId={artistId}
                        tracks={tracks}
                        linkedTrackId={linkedTrackId}
                        revealLinkedTrack={revealLinkedTrack}
                        activeTrack={activeTrack}
                        trackActions={trackActions}
                        onTrackSelect={onTrackSelect}
                    />
                    {artist.tracks.length > trackPreviewSize && (
                        <button
                            className="artist-page__more"
                            type="button"
                            aria-expanded={allTracks ? 'true' : 'false'}
                            onClick={() => setExpanded(!allTracks)}
                        >
                            <span className="artist-page__more-label">{allTracks ? 'Свернуть' : 'Смотреть все'}</span>
                            <img className="artist-page__more-icon" src={chevronSmall} alt="" />
                        </button>
                    )}
                </section>
                <section className="artist-page__albums" aria-labelledby="artist-albums-title">
                    <h2
                        className="artist-page__section-title artist-page__section-title--albums"
                        id="artist-albums-title"
                    >
                        Альбомы
                    </h2>
                    <ArtistAlbums albums={albums} artistId={artist.id} />
                    {artist.albums.length > albumPreviewSize && (
                        <button
                            className="artist-page__more"
                            type="button"
                            aria-expanded={allAlbums ? 'true' : 'false'}
                            onClick={() => setAllAlbums(!allAlbums)}
                        >
                            <span className="artist-page__more-label">{allAlbums ? 'Свернуть' : 'Смотреть все'}</span>
                            <img className="artist-page__more-icon" src={chevronSmall} alt="" />
                        </button>
                    )}
                </section>
            </div>
        </div>
    )
}
