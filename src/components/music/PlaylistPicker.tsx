import { createElement, useState } from '@navse200/my-react'
import type { createPlaylists } from '../../features/music/playlists.ts'
import { errorMessage } from '../../shared/lib/forms.ts'
import type { Track } from '../../types/domain.ts'
import { Modal } from '../modal/Modal.tsx'
import { modals } from '../modal/manager.ts'
import { CatalogCover } from './CatalogCover.tsx'
import { usePlaylistForm } from './PlaylistForm.tsx'
import { TrackDetails } from './TrackList.tsx'
import './PlaylistDialogs.scss'

interface Props {
    track: Track
    playlists: ReturnType<typeof createPlaylists>
}

export function PlaylistPicker({ track, playlists }: Props) {
    const { items, status, error, membership, membershipError } = playlists.getState()
    const [creating, setCreating] = useState(false)
    const [saving, setSaving] = useState('')
    const [failure, setFailure] = useState('')

    const checked = membership?.trackId === track.id
    const addTrack = async (id: string) => {
        const dialog = modals.getState().content
        await playlists.addTracks(id, [track])
        if (creating && modals.getState().content === dialog) setCreating(false)
    }
    const form = usePlaylistForm({ onSave: playlists.save, onAdd: addTrack })

    const toggleTrack = async (id: string, added: boolean) => {
        if (saving || !checked) return
        const dialog = modals.getState().content
        setSaving(id)
        setFailure('')
        try {
            if (added) await playlists.removeTrack(id, track.id)
            else await addTrack(id)
        } catch (reason) {
            if (modals.getState().content !== dialog) return
            setFailure(errorMessage(reason))
        } finally {
            if (modals.getState().content === dialog) setSaving('')
        }
    }

    const choose = (
        <div>
            <TrackDetails track={track} />
            {(error || membershipError) && (
                <div className="track-list-message" role="alert">
                    <span>{error || membershipError}</span>
                    <button type="button" onClick={() => void playlists.loadForTrack(track.id)}>
                        Повторить
                    </button>
                </div>
            )}
            {status === 'loading' && !items.length && <p role="status">Загружаем плейлисты…</p>}
            {status === 'ready' && checked && !items.length && (
                <div className="playlist-dialog__actions">
                    <p>Создайте плейлист, чтобы добавить этот трек.</p>
                    <button type="button" className="catalog-button" onClick={() => setCreating(true)}>
                        Создать плейлист
                    </button>
                </div>
            )}
            {items.length > 0 && (
                <ul className="playlist-picker playlist-picker--library">
                    {items.map(playlist => {
                        const done = checked && membership.ids.includes(playlist.id)
                        const label = !checked ? 'Проверяем…' : done ? 'Добавлено' : 'Добавить'
                        const action = done ? `Убрать из «${playlist.name}»` : `Добавить в «${playlist.name}»`
                        return (
                            <li key={playlist.id} className="playlist-picker__row">
                                <CatalogCover src={playlist.cover} />
                                <span className="playlist-picker__meta">
                                    <strong>{playlist.name}</strong>
                                </span>
                                <button
                                    type="button"
                                    className="catalog-button"
                                    disabled={!checked}
                                    aria-disabled={saving ? 'true' : undefined}
                                    aria-busy={saving === playlist.id ? 'true' : undefined}
                                    aria-pressed={done ? 'true' : 'false'}
                                    aria-label={action}
                                    title={action}
                                    onClick={() => void toggleTrack(playlist.id, done)}
                                >
                                    {label}
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
            {failure && (
                <p className="playlist-dialog__error" role="alert">
                    {failure}
                </p>
            )}
        </div>
    )

    return (
        <Modal
            className={`playlist-dialog playlist-dialog--${creating ? 'form' : 'choose'}`}
            title={creating ? form.title : 'Добавить в плейлист'}
            busy={creating && form.busy}
            dismissOnBackdrop
        >
            {creating ? form.form : choose}
        </Modal>
    )
}
