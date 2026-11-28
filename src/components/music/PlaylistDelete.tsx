import { createElement, useState } from '@navse200/my-react'
import { Modal } from '../modal/Modal.tsx'
import { modals } from '../modal/manager.ts'
import { errorMessage } from '../../shared/lib/forms.ts'
import type { Playlist } from '../../features/music/playlists.ts'
import './PlaylistDialogs.scss'

export function PlaylistDelete({ playlist, onDelete }: { playlist: Playlist; onDelete: () => Promise<void> }) {
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const confirm = async () => {
        if (busy) return
        setBusy(true)
        setError('')
        try {
            await onDelete()
            modals.close()
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            setBusy(false)
        }
    }
    return (
        <Modal className="playlist-dialog playlist-dialog--delete" title="Удалить плейлист?">
            <p>Плейлист «{playlist.name}» будет удалён.</p>
            {error && (
                <p className="playlist-dialog__error" role="alert">
                    {error}
                </p>
            )}
            <div className="playlist-dialog__actions">
                <button
                    className="catalog-button catalog-button--dark"
                    type="button"
                    onClick={modals.close}
                    disabled={busy}
                >
                    Отмена
                </button>
                <button
                    className="catalog-button catalog-button--coral"
                    type="button"
                    onClick={confirm}
                    disabled={busy}
                >
                    Удалить
                </button>
            </div>
        </Modal>
    )
}
