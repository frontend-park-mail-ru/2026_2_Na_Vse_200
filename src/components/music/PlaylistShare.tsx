import { Modal } from '../modal/Modal.tsx'
import { modals } from '../modal/manager.ts'
import { createElement, useState } from '@navse200/my-react'
import { PlaylistAccessError, type createPlaylists } from '../../features/music/playlists.ts'
import { playlistHref } from '../../features/music/catalog.ts'
import { errorMessage } from '../../shared/lib/forms.ts'
import './PlaylistDialogs.scss'

interface Props {
    id: string
    shareActive?: boolean
    publicPath?: string
    changeShare?: ReturnType<typeof createPlaylists>['changeShare']
}

export function PlaylistShare({ id, publicPath, changeShare, shareActive }: Props) {
    const [busy, setBusy] = useState(false)
    const [toast, setToast] = useState('')
    const [error, setError] = useState<Error | null>(null)
    const [lifetime] = useState({ mounted: false, timer: 0 })
    const [refs] = useState({
        attach(element: Element | null) {
            lifetime.mounted = !!element
            if (!element) window.clearTimeout(lifetime.timer)
        },
    })

    const run = async (method: 'POST' | 'DELETE') => {
        if (busy) return
        window.clearTimeout(lifetime.timer)
        setBusy(true)
        setError(null)
        setToast('')
        try {
            const url = publicPath ? new URL(publicPath, window.location.origin).href : await changeShare?.(id, method)
            if (!lifetime.mounted) return
            if (method === 'POST') {
                if (!url) throw new Error('Не удалось получить ссылку.')
                try {
                    await navigator.clipboard.writeText(url)
                } catch {
                    if (lifetime.mounted)
                        modals.open(
                            <Modal
                                className="playlist-dialog playlist-dialog--delete"
                                title="Скопируйте ссылку вручную"
                            >
                                <label className="playlist-dialog__field">
                                    Ссылка на плейлист
                                    <input
                                        type="text"
                                        readOnly
                                        value={url}
                                        onFocus={event => (event.currentTarget as HTMLInputElement).select()}
                                    />
                                </label>
                            </Modal>,
                        )
                    return
                }
                if (!lifetime.mounted) return
                setToast('Ссылка на плейлист скопирована')
            } else {
                setToast('Доступ по ссылке отключён')
            }
            lifetime.timer = window.setTimeout(() => setToast(''), 3500)
        } catch (failure) {
            if (lifetime.mounted) setError(failure instanceof Error ? failure : new Error(errorMessage(failure)))
        } finally {
            if (lifetime.mounted) setBusy(false)
        }
    }

    const confirmRevoke = () => {
        setError(null)
        setToast('')
        modals.open(
            <Modal className="playlist-dialog playlist-dialog--delete" title="Отключить доступ по ссылке?">
                <p>Старая ссылка перестанет работать. Вы сможете создать новую в любой момент.</p>
                <div className="playlist-dialog__actions">
                    <button className="catalog-button catalog-button--dark" type="button" onClick={modals.close}>
                        Отмена
                    </button>
                    <button
                        className="catalog-button catalog-button--coral"
                        type="button"
                        onClick={() => {
                            modals.close()
                            void run('DELETE')
                        }}
                    >
                        Отключить доступ
                    </button>
                </div>
            </Modal>,
        )
    }

    return (
        <div className="playlist-share" ref={refs.attach}>
            <button type="button" className="catalog-button" disabled={busy} onClick={() => void run('POST')}>
                {publicPath ? 'Скопировать ссылку' : 'Поделиться'}
            </button>
            {changeShare && shareActive && (
                <button
                    type="button"
                    className="catalog-button catalog-button--dark"
                    disabled={busy}
                    onClick={confirmRevoke}
                >
                    Отозвать ссылку
                </button>
            )}
            {toast && (
                <div className="playlist-share__toast" role="status">
                    {toast}
                </div>
            )}
            {error && (
                <div className="playlist-share__toast playlist-share__toast--error" role="alert">
                    <span>{error.message}</span>
                    <button
                        className="playlist-share__dismiss"
                        type="button"
                        aria-label="Закрыть уведомление"
                        onClick={() => setError(null)}
                    >
                        ×
                    </button>
                    {error instanceof PlaylistAccessError && error.status === 401 && (
                        <a
                            className="playlist-share__link"
                            href={'/login?next=' + encodeURIComponent(playlistHref(id))}
                            data-link
                        >
                            Войти
                        </a>
                    )}
                    {error instanceof PlaylistAccessError && error.status === 404 && (
                        <a className="playlist-share__link" href="/" data-link>
                            На главную
                        </a>
                    )}
                </div>
            )}
        </div>
    )
}
