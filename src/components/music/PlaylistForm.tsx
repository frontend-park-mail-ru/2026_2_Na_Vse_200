import { createElement, useState } from '@navse200/my-react'
import { Modal } from '../modal/Modal.tsx'
import { modals } from '../modal/manager.ts'
import { CatalogCover } from './CatalogCover.tsx'
import { errorMessage } from '../../shared/lib/forms.ts'
import type { Playlist, PlaylistDetails } from '../../features/music/playlists.ts'
import './PlaylistDialogs.scss'

interface Props {
    playlist?: Playlist
    onSave: (details: PlaylistDetails) => Promise<string | void>
    onAdd?: (id: string) => Promise<void>
}

export function usePlaylistForm({ playlist, onSave, onAdd }: Props) {
    const [cover, setCover] = useState(playlist?.cover ?? '')
    const [coverFile, setCoverFile] = useState<File | undefined>(undefined)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [createdId, setCreatedId] = useState('')

    const upload = (event: Event) => {
        const input = event.currentTarget as HTMLInputElement
        const file = input.files?.[0]
        if (!file) return
        input.value = ''
        if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
            setError('Выберите JPG или PNG размером до 2 МБ.')
            return
        }
        setError('')
        setBusy(true)
        const reader = new FileReader()
        reader.onload = () => {
            if (!input.isConnected) return
            const image = new Image()
            image.onload = () => {
                if (!input.isConnected) return
                setCover(image.src)
                setCoverFile(file)
                setBusy(false)
            }
            image.onerror = () => {
                if (!input.isConnected) return
                setError('Не удалось открыть изображение.')
                setBusy(false)
            }
            image.src = String(reader.result)
        }
        reader.onerror = () => {
            if (!input.isConnected) return
            setError('Не удалось прочитать изображение.')
            setBusy(false)
        }
        reader.readAsDataURL(file)
    }

    const submit = async (event: Event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget as HTMLFormElement)
        const name = String(data.get('name') ?? '').trim()
        if (!name && !createdId) {
            setError('Введите название плейлиста.')
            return
        }
        if (busy) return
        const dialog = modals.getState().content
        setBusy(true)
        setError('')
        let id = createdId
        try {
            const description = String(data.get('description') ?? '').trim()
            if (!id) id = (await onSave({ name, description, cover, coverFile })) ?? ''
            if (id && onAdd && modals.getState().content === dialog) {
                await onAdd(id)
                return
            }
            if (modals.getState().content === dialog) modals.close()
        } catch (failure) {
            if (modals.getState().content !== dialog) return
            if (id) setCreatedId(id)
            setError(errorMessage(failure))
            setBusy(false)
        }
    }

    const title = createdId ? 'Плейлист создан' : playlist ? 'Редактировать плейлист' : 'Новый плейлист'
    const submitLabel = playlist ? 'Сохранить' : onAdd ? 'Создать и добавить' : 'Создать'

    const form = (
        <form className="playlist-dialog__form" onSubmit={submit}>
            {!createdId && (
                <div className="playlist-dialog__upload">
                    <CatalogCover className="playlist-dialog__cover" src={cover} />
                    <div>
                        <input
                            className="playlist-dialog__file"
                            id="playlist-cover"
                            type="file"
                            accept="image/jpeg,image/png"
                            onChange={upload}
                            disabled={busy}
                        />
                        <label className="catalog-button" htmlFor="playlist-cover">
                            {playlist ? 'Изменить обложку' : 'Загрузить обложку'}
                        </label>
                        <small>JPG или PNG</small>
                    </div>
                </div>
            )}
            {!createdId && (
                <label className="playlist-dialog__field">
                    Название
                    <input
                        name="name"
                        value={playlist?.name ?? ''}
                        placeholder="Мой плейлист"
                        maxLength={100}
                        required
                    />
                </label>
            )}
            {!createdId && (
                <label className="playlist-dialog__field">
                    Описание
                    <textarea name="description" placeholder="Добавьте описание" maxLength={500}>
                        {playlist?.description ?? ''}
                    </textarea>
                </label>
            )}
            {error && (
                <p className="playlist-dialog__error" role="alert">
                    {createdId && 'Не удалось добавить трек. '}
                    {error}
                </p>
            )}
            <div className="playlist-dialog__actions">
                <button
                    className="catalog-button catalog-button--coral"
                    type="button"
                    onClick={modals.close}
                    disabled={busy}
                >
                    Отмена
                </button>
                <button className="catalog-button" type="submit" disabled={busy}>
                    {createdId ? 'Добавить трек' : submitLabel}
                </button>
            </div>
        </form>
    )
    return { title, busy, form }
}

export function PlaylistForm(props: Props) {
    const { title, busy, form } = usePlaylistForm(props)
    return (
        <Modal className="playlist-dialog playlist-dialog--form" title={title} busy={busy}>
            {form}
        </Modal>
    )
}
