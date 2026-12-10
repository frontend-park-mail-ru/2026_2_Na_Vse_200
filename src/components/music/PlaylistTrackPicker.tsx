import { createElement, useState } from '@navse200/my-react'
import { Modal } from '../modal/Modal.tsx'
import { modals } from '../modal/manager.ts'
import { CatalogCover } from './CatalogCover.tsx'
import { CatalogSearchField } from './CatalogSearchField.tsx'
import { formatDuration } from './TrackList.tsx'
import type { createSearch } from '../../features/music/controllers.ts'
import { getArtistName, getTrackCover } from '../../features/music/presentation.ts'
import { errorMessage } from '../../shared/lib/forms.ts'
import type { Playlist } from '../../features/music/playlists.ts'
import type { Track } from '../../types/domain.ts'
import './PlaylistDialogs.scss'

interface Props {
    playlist: Playlist
    search: ReturnType<typeof createSearch>
    onSave: (tracks: Track[]) => Promise<void>
}

export function PlaylistTrackPicker({ playlist, search, onSave }: Props) {
    const [query, setQuery] = useState('')
    const [selected, setSelected] = useState<Track[]>([])
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const state = search.getState()
    const existing = new Set(playlist.tracks.map(track => String(track.id)))
    const results = state.results.tracks
    const changeQuery = (value: string) => {
        setQuery(value)
        search.loadDebounced(value, 'tracks')
    }
    const submit = async (event: Event) => {
        event.preventDefault()
        if (!selected.length || busy) return
        setBusy(true)
        setError('')
        try {
            await onSave(selected)
            modals.close()
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            setBusy(false)
        }
    }

    return (
        <Modal className="playlist-dialog playlist-dialog--picker" title="Добавить треки">
            <form onSubmit={submit}>
                <p className="playlist-dialog__subtitle">В плейлист «{playlist.name}»</p>
                <CatalogSearchField
                    query={query}
                    onChange={changeQuery}
                    label="Найти трек"
                    placeholder="Трек или исполнитель"
                />
                <div className="playlist-picker__results" role="region" aria-label="Результаты поиска" tabIndex={0}>
                    {results.length ? (
                        <ul className="playlist-picker" aria-label="Треки для добавления">
                            {results.map(track => {
                                const added = existing.has(String(track.id))
                                const checked = selected.some(item => item.id === track.id)
                                return (
                                    <li key={track.id}>
                                        <label
                                            className={`playlist-picker__row${checked ? ' playlist-picker__row--selected' : ''}`}
                                        >
                                            <CatalogCover src={getTrackCover(track)} />
                                            <span className="playlist-picker__meta">
                                                <strong>{track.title || 'Без названия'}</strong>
                                                <small>{getArtistName(track)}</small>
                                            </span>
                                            {added ? (
                                                <small>Уже в плейлисте</small>
                                            ) : (
                                                <span className="playlist-picker__choice">
                                                    <small>{formatDuration(track)}</small>
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        disabled={busy}
                                                        aria-label={`Выбрать ${track.title || 'трек'}`}
                                                        onChange={() =>
                                                            setSelected(current =>
                                                                checked
                                                                    ? current.filter(item => item.id !== track.id)
                                                                    : [...current, track],
                                                            )
                                                        }
                                                    />
                                                </span>
                                            )}
                                        </label>
                                    </li>
                                )
                            })}
                        </ul>
                    ) : state.status === 'error' ? (
                        <div className="track-list-message" role="alert">
                            <span>{state.error}</span>
                            <button type="button" onClick={search.retry}>
                                Попробовать ещё раз
                            </button>
                        </div>
                    ) : (
                        <p className="playlist-dialog__empty" role="status">
                            {state.status === 'ready' ? 'Треки не найдены.' : 'Загружаем треки…'}
                        </p>
                    )}
                    {state.results.hasMore.tracks && (
                        <button
                            type="button"
                            className="catalog-button"
                            disabled={state.loadingMore || busy}
                            onClick={search.more}
                        >
                            {state.loadingMore ? 'Загружаем…' : 'Загрузить ещё'}
                        </button>
                    )}
                    {state.status === 'ready' && state.error && <p role="alert">{state.error}</p>}
                </div>
                {error && (
                    <p className="playlist-dialog__error" role="alert">
                        {error}
                    </p>
                )}
                <div className="playlist-dialog__actions">
                    <strong className="playlist-dialog__selection">Выбрано: {selected.length}</strong>
                    <button
                        className="catalog-button catalog-button--coral"
                        type="button"
                        onClick={modals.close}
                        disabled={busy}
                    >
                        Отмена
                    </button>
                    <button className="catalog-button" type="submit" disabled={busy || !selected.length}>
                        Добавить
                    </button>
                </div>
            </form>
        </Modal>
    )
}
