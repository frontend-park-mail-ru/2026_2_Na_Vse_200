import { createElement, useState } from '@navse200/my-react'
import { Modal } from '../../components/modal/Modal.tsx'
import { modals } from '../../components/modal/manager.ts'
import { CatalogSearchField } from '../../components/music/CatalogSearchField.tsx'
import { TrackDetails } from '../../components/music/TrackList.tsx'
import { Icon } from '../../components/ui/Icon.tsx'
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton.tsx'
import type { Track } from '../../types/domain.ts'
import { trackCount } from '../music/catalog.ts'
import { findOrCreateRoom, parseRoomInvite, roomPath, roomTitleError, type RoomSnapshot } from './api.ts'
import type { RoomController } from './controller.ts'
import '../../pages/CatalogPages.scss'
import './RoomPage.scss'

export function RoomLobby({ navigate }: { navigate: (url: string) => void }) {
    const [title, setTitle] = useState('Вечерний сет')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const open = async (value: string) => {
        if (busy) return
        const validation = roomTitleError(value)
        if (validation) {
            setError(validation)
            return
        }
        setBusy(true)
        setError('')
        try {
            const id = await findOrCreateRoom(value.trim())
            navigate(roomPath(id) + '/host')
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Не удалось открыть комнату.')
        } finally {
            setBusy(false)
        }
    }

    return (
        <section className="room-page">
            <a className="room-back" href="/" data-link>
                На главную
            </a>
            <header className="room-heading">
                <div>
                    <h1 tabIndex={-1}>Музыкальная комната</h1>
                    <p>Подключите колонку и соберите общую очередь с друзьями.</p>
                </div>
            </header>
            <div className="room-lobby">
                <form
                    className="room-form"
                    onSubmit={event => {
                        event.preventDefault()
                        void open(title)
                    }}
                >
                    <label className="room-field">
                        Название комнаты
                        <input
                            value={title}
                            aria-describedby="room-lobby-title-help"
                            onInput={event => {
                                setTitle((event.currentTarget as HTMLInputElement).value)
                                setError('')
                            }}
                        />
                        <small className="room-feedback" id="room-lobby-title-help">
                            От 1 до 60 символов
                        </small>
                    </label>
                    <div className="room-actions">
                        <button className="catalog-button" disabled={busy} type="submit">
                            Создать комнату
                        </button>
                        <button
                            className="catalog-button catalog-button--dark"
                            type="button"
                            disabled={busy}
                            onClick={() => modals.open(<JoinByLink navigate={navigate} />)}
                        >
                            Войти по ссылке
                        </button>
                    </div>
                    {error && (
                        <p className="room-error" role="alert">
                            {error}
                        </p>
                    )}
                </form>
            </div>
        </section>
    )
}

function JoinByLink({ navigate }: { navigate: (url: string) => void }) {
    const [value, setValue] = useState('')
    const [invalid, setInvalid] = useState(false)
    return (
        <Modal title="Войти по ссылке" className="room-dialog">
            <form
                className="room-form"
                onSubmit={event => {
                    event.preventDefault()
                    const url = parseRoomInvite(value)
                    if (url) navigate(url)
                    else setInvalid(true)
                }}
            >
                <label className="room-field">
                    Ссылка-приглашение
                    <input
                        value={value}
                        aria-invalid={invalid}
                        aria-describedby={invalid ? 'room-link-error' : undefined}
                        onInput={event => {
                            setValue((event.currentTarget as HTMLInputElement).value)
                            setInvalid(false)
                        }}
                    />
                </label>
                {invalid && (
                    <p className="room-error" id="room-link-error" role="alert">
                        Вставьте полную ссылку-приглашение на комнату 2une.
                    </p>
                )}
                <button className="catalog-button" type="submit">
                    Продолжить
                </button>
            </form>
        </Modal>
    )
}

export function RoomEntryStatus({ retry }: { retry?: () => void }) {
    return (
        <section className="room-page room-gate">
            <div className="room-gate__card">
                <h1 tabIndex={-1}>Музыкальная комната</h1>
                {retry ? (
                    <div className="room-form">
                        <p className="room-error" role="alert">
                            Не удалось проверить активную комнату.
                        </p>
                        <button className="catalog-button" type="button" onClick={retry}>
                            Попробовать ещё раз
                        </button>
                    </div>
                ) : (
                    <LoadingSkeleton label="Проверяем активную комнату" />
                )}
            </div>
        </section>
    )
}

function Invitation({ controller }: { controller: RoomController }) {
    const [copied, setCopied] = useState(false)
    const [failed, setFailed] = useState(false)
    const { qr } = controller.getState()
    const link = controller.getInvite()
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link)
            setFailed(false)
            setCopied(true)
        } catch {
            setCopied(false)
            setFailed(true)
            const input = document.querySelector<HTMLInputElement>('.room-invite__link')
            input?.focus()
            input?.select()
        }
    }
    return (
        <Modal title="Пригласить друзей" className="room-dialog">
            <div className="room-invite">
                <div className="room-form">
                    <p>Отправьте ссылку друзьям. Войти можно с аккаунтом 2une.</p>
                    <label className="room-field">
                        Ссылка для гостей
                        <input className="room-invite__link" type="text" readOnly value={link} />
                    </label>
                    <button
                        className="catalog-button room-icon-button room-invite__copy"
                        type="button"
                        onClick={() => void copy()}
                    >
                        {copied && <Icon name="check" size={18} />}
                        {copied ? 'Ссылка скопирована' : 'Копировать ссылку'}
                    </button>
                    <span className="room-sr-only" role="status">
                        {copied ? 'Ссылка скопирована.' : ''}
                    </span>
                    {failed && <p role="status">Скопируйте выделенную ссылку вручную.</p>}
                </div>
                <div className="room-invite__code">
                    {qr ? <img src={qr} alt="QR-код для входа в комнату" /> : <p role="status">Готовим QR-код…</p>}
                    <small>Откройте камерой телефона</small>
                </div>
            </div>
        </Modal>
    )
}

function TrackSearch({
    controller,
    open,
    setOpen,
}: {
    controller: RoomController
    open: boolean
    setOpen: (open: boolean) => void
}) {
    const { searchStatus, searchError, results, query } = controller.getState()
    const showResults = open && Boolean(query.trim())
    return (
        <div
            className="room-search room-search--overlay"
            onFocusIn={event => {
                if (event.target instanceof HTMLInputElement) setOpen(true)
            }}
            onClick={event => {
                if (event.target instanceof HTMLInputElement) setOpen(true)
            }}
            onFocusOut={event => {
                const search = event.currentTarget as HTMLElement
                if (!event.relatedTarget || search.contains(event.relatedTarget as Node)) return
                queueMicrotask(() => {
                    if (search.isConnected && !search.contains(document.activeElement)) setOpen(false)
                })
            }}
            onKeyDown={event => {
                if (showResults && event.key === 'Escape') {
                    event.preventDefault()
                    const input = (event.currentTarget as HTMLElement).querySelector('input')
                    input?.focus()
                    setOpen(false)
                }
            }}
        >
            <CatalogSearchField
                query={query}
                onChange={value => {
                    setOpen(true)
                    controller.search(value)
                }}
                placeholder="Найти трек в каталоге"
                label="Найти трек в каталоге"
            />
            {showResults && (
                <div className="room-search__panel">
                    {searchStatus === 'loading' && (
                        <p className="room-feedback" role="status">
                            Ищем треки…
                        </p>
                    )}
                    {searchStatus === 'failed' && (
                        <div className="room-actions" role="alert">
                            {searchError}
                            <button
                                type="button"
                                className="catalog-button catalog-button--dark"
                                onClick={controller.retrySearch}
                            >
                                Повторить поиск
                            </button>
                        </div>
                    )}
                    {searchStatus === 'ready' && !results.length && <p className="room-feedback">Треки не найдены.</p>}
                    {searchStatus === 'ready' && searchError && (
                        <p className="room-error" role="alert">
                            {searchError}
                        </p>
                    )}
                    {results.length > 0 && (
                        <ul className="track-list room-list room-search-results" aria-label="Результаты поиска">
                            {results.map(track => (
                                <li className="track-list__item" key={track.id}>
                                    <TrackDetails track={track} />
                                    <AddToRoom
                                        controller={controller}
                                        track={track}
                                        onComplete={() => setOpen(false)}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    )
}

function AddToRoom({
    controller,
    track,
    onComplete,
}: {
    controller: RoomController
    track: Track
    onComplete?: () => void
}) {
    const { pending, disconnected } = controller.getState()
    return (
        <button
            className="catalog-button catalog-button--dark room-add"
            type="button"
            disabled={pending || disconnected}
            aria-label={`Добавить «${track.title}» в очередь`}
            onClick={() =>
                void controller.add(track, Boolean(onComplete)).then(added => {
                    if (added) onComplete?.()
                })
            }
        >
            Добавить в очередь
        </button>
    )
}

function RoomHistory({ controller }: { controller: RoomController }) {
    const { history, historyStatus, historyError } = controller.getState()
    return (
        <div className="room-search">
            {historyStatus === 'loading' && !history.length && <p role="status">Загружаем историю…</p>}
            {historyStatus === 'failed' && (
                <div className="room-actions" role="alert">
                    {historyError}
                    <button
                        className="catalog-button catalog-button--dark"
                        type="button"
                        onClick={controller.refreshHistory}
                    >
                        Повторить
                    </button>
                </div>
            )}
            {history.length ? (
                <ol className="track-list room-list room-history" aria-label="Прослушанные треки">
                    {history.map(item => (
                        <li className="track-list__item" key={item.id}>
                            <TrackDetails track={item.track} />
                            <AddToRoom controller={controller} track={item.track} />
                        </li>
                    ))}
                </ol>
            ) : (
                historyStatus === 'ready' && (
                    <p className="room-queue__empty">Здесь появятся треки после воспроизведения.</p>
                )
            )}
        </div>
    )
}

function RenameRoom({ controller }: { controller: RoomController }) {
    const [title, setTitle] = useState(controller.getState().room?.title ?? '')
    const [validation, setValidation] = useState('')
    const { access, pending, disconnected, error } = controller.getState()
    const submit = () => {
        const problem = roomTitleError(title)
        setValidation(problem)
        if (problem) return
        void controller.rename(title.trim()).then(saved => {
            if (saved) modals.close()
        })
    }

    return (
        <Modal title="Переименовать комнату" className="room-dialog" busy={pending}>
            <form
                className="room-form"
                onSubmit={event => {
                    event.preventDefault()
                    submit()
                }}
            >
                <label className="room-field">
                    Название комнаты
                    <input
                        value={title}
                        disabled={pending}
                        aria-describedby="room-rename-title-help"
                        onInput={event => {
                            setTitle((event.currentTarget as HTMLInputElement).value)
                            setValidation('')
                            controller.clearError()
                        }}
                    />
                    <small className="room-feedback" id="room-rename-title-help">
                        От 1 до 60 символов
                    </small>
                </label>
                {(validation || error) && (
                    <p className="room-error" role="alert">
                        {validation || error}
                    </p>
                )}
                <button
                    className="catalog-button"
                    type="submit"
                    disabled={access !== 'ready' || pending || disconnected}
                >
                    Сохранить название
                </button>
            </form>
        </Modal>
    )
}

function FinishRoom({ controller, navigate }: { controller: RoomController; navigate: (url: string) => void }) {
    const [save, setSave] = useState(false)
    const { access, room, pending, disconnected, error } = controller.getState()
    const { host } = controller
    const canSave = Boolean(room?.has_tracks)
    return (
        <Modal title={host ? 'Завершить комнату?' : 'Выйти из комнаты?'} className="room-dialog" busy={pending}>
            <div className="room-form">
                <p>
                    {host
                        ? 'Музыка остановится, а приглашение перестанет действовать.'
                        : 'Чтобы снова присоединиться, откройте ссылку-приглашение.'}
                </p>
                <label className="room-save-playlist">
                    <input
                        type="checkbox"
                        checked={save && canSave}
                        disabled={pending || !canSave}
                        onChange={event => setSave((event.currentTarget as HTMLInputElement).checked)}
                    />
                    Сохранить треки в плейлист
                </label>
                {error && (
                    <p className="room-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="room-actions room-dialog__actions">
                    <button
                        className="catalog-button"
                        type="button"
                        disabled={access !== 'ready' || pending || disconnected}
                        onClick={() =>
                            void controller.finish(save && canSave).then(done => {
                                if (done) navigate('/')
                            })
                        }
                    >
                        {host ? 'Завершить' : 'Выйти'}
                    </button>
                    <button
                        className="catalog-button catalog-button--dark"
                        type="button"
                        disabled={pending}
                        onClick={modals.close}
                    >
                        Вернуться в комнату
                    </button>
                </div>
            </div>
        </Modal>
    )
}

interface QueueDrag {
    pointer: number
    list: HTMLOListElement
    viewport: HTMLElement
    index: number
    revision: number
    order: string[]
    startY: number
    grabOffset: number
    x: number
    y: number
    frame: number
}

function dropIndex(drag: QueueDrag) {
    const { left, right } = drag.list.getBoundingClientRect()
    const { top, bottom } = drag.viewport.getBoundingClientRect()
    if (drag.x < left || drag.x > right || drag.y < top || drag.y > bottom) return drag.index
    const rows = Array.from(drag.list.children).filter(row => !row.classList.contains('room-list__ghost'))
    const index = rows.findIndex(row => drag.y < row.getBoundingClientRect().bottom)
    return index === -1 ? rows.length - 1 : index
}

function RoomQueue({
    room,
    host,
    disabled,
    controller,
}: {
    room: RoomSnapshot
    host: boolean
    disabled: boolean
    controller: RoomController
}) {
    const [gesture] = useState<{ drag: QueueDrag | null }>({ drag: null })
    const [preview, setPreview] = useState<{ from: number; to: number; top: number } | null>(null)
    const draggedItem = preview ? room.queue.find(item => item.id === gesture.drag?.order[preview.from]) : undefined

    const move = (from: number, to: number, order: string[], revision: number) => {
        if (disabled || to < 0 || to >= order.length || from === to) return
        const [item] = order.splice(from, 1)
        order.splice(to, 0, item)
        void controller.reorder(order, revision)
    }

    const stop = () => {
        if (!gesture.drag) return
        cancelAnimationFrame(gesture.drag.frame)
        gesture.drag = null
        setPreview(null)
    }

    const start = (event: PointerEvent, index: number) => {
        if (event.button !== 0 || gesture.drag) return
        const handle = event.currentTarget as HTMLButtonElement
        const row = handle.closest('li')
        const list = handle.closest('ol')
        const viewport = list?.closest<HTMLElement>('.app-shell__content')
        if (!row || !list || !viewport) return
        handle.setPointerCapture(event.pointerId)
        const drag = {
            pointer: event.pointerId,
            list,
            viewport,
            index,
            revision: room.revision,
            order: room.queue.map(item => item.id),
            startY: event.clientY,
            grabOffset: event.clientY - row.getBoundingClientRect().top,
            x: event.clientX,
            y: event.clientY,
            frame: 0,
        }
        gesture.drag = drag
        const follow = () => {
            if (gesture.drag !== drag || !list.isConnected) return
            if (Math.abs(drag.y - drag.startY) >= 5) {
                const { top, bottom } = viewport.getBoundingClientRect()
                const { left, right } = list.getBoundingClientRect()
                if (drag.x >= left && drag.x <= right) {
                    if (drag.y < top + 36) viewport.scrollTop -= 8
                    else if (drag.y > bottom - 36) viewport.scrollTop += 8
                }
                const to = dropIndex(drag)
                const ghostTop = drag.y - list.getBoundingClientRect().top - drag.grabOffset
                setPreview(previous =>
                    previous?.to === to && previous.top === ghostTop ? previous : { from: index, to, top: ghostTop },
                )
            }
            drag.frame = requestAnimationFrame(follow)
        }
        drag.frame = requestAnimationFrame(follow)
    }

    const updatePointer = (event: PointerEvent) => {
        const drag = gesture.drag
        if (drag?.pointer !== event.pointerId) return
        drag.x = event.clientX
        drag.y = event.clientY
        return drag
    }

    return (
        <ol
            className={`track-list room-list${host ? ' room-list--manage' : ''}`}
            aria-label="Общая очередь"
            onPointerMove={updatePointer}
            onPointerUp={event => {
                const drag = updatePointer(event)
                if (!drag) return
                stop()
                if (Math.abs(drag.y - drag.startY) >= 5) {
                    move(drag.index, dropIndex(drag), drag.order, drag.revision)
                }
            }}
            onPointerCancel={event => {
                if (gesture.drag?.pointer === event.pointerId) stop()
            }}
            onLostPointerCapture={event => {
                if (gesture.drag?.pointer === event.pointerId) stop()
            }}
        >
            {room.queue.map((item, index) => (
                <li
                    key={item.id}
                    className={
                        'track-list__item' +
                        (preview?.from === index
                            ? ' room-list__dragging'
                            : controller.getState().addedItem === item.id
                              ? ' track-list__item--active'
                              : '')
                    }
                    data-drop-side={
                        preview?.to === index && preview.from !== index
                            ? preview.from < index
                                ? 'after'
                                : 'before'
                            : undefined
                    }
                >
                    <TrackDetails track={item.track} index={index} />
                    <small className="room-list__author">{item.added_by}</small>
                    {(host || item.can_remove) && (
                        <div className="room-list__actions">
                            {host && (
                                <button
                                    className="room-control room-drag-handle"
                                    type="button"
                                    title="Перетащить трек"
                                    aria-label={`Переместить «${item.track.title}»`}
                                    aria-keyshortcuts="ArrowUp ArrowDown"
                                    disabled={disabled || room.queue.length < 2}
                                    onPointerDown={event => start(event, index)}
                                    onKeyDown={event => {
                                        if (event.key === 'Escape') stop()
                                        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                                        event.preventDefault()
                                        move(
                                            index,
                                            index + (event.key === 'ArrowUp' ? -1 : 1),
                                            room.queue.map(track => track.id),
                                            room.revision,
                                        )
                                    }}
                                >
                                    <span className="room-drag-grip" aria-hidden="true" />
                                </button>
                            )}
                            <button
                                className="room-control"
                                type="button"
                                title="Убрать из очереди"
                                aria-label={`Убрать из очереди «${item.track.title}»`}
                                disabled={disabled}
                                onClick={() => void controller.remove(item.id)}
                            >
                                <Icon name="trash" size={16} />
                            </button>
                        </div>
                    )}
                </li>
            ))}
            {preview && draggedItem && (
                <li
                    className="track-list__item track-list__item--active room-list__ghost"
                    aria-hidden="true"
                    style={{ transform: `translateY(${preview.top}px)` }}
                >
                    <TrackDetails track={draggedItem.track} index={preview.from} />
                    <small className="room-list__author">{draggedItem.added_by}</small>
                </li>
            )}
        </ol>
    )
}

export function RoomPage({
    host,
    controller,
    navigate,
}: {
    host: boolean
    controller: RoomController
    navigate: (url: string) => void
}) {
    const [searchOpen, setSearchOpen] = useState(false)
    const { access, room, pending, disconnected, playerBusy, error, playback, historyOpen, notice } =
        controller.getState()

    if (access !== 'ready' || !room) {
        return (
            <section className="room-page room-gate">
                <div className="room-gate__card">
                    {access === 'join' && (
                        <button
                            className="room-control room-gate__close"
                            type="button"
                            aria-label="Закрыть приглашение"
                            onClick={() => {
                                controller.dismissInvite()
                                navigate('/rooms')
                            }}
                        >
                            <Icon name="close" size={20} />
                        </button>
                    )}
                    <h1 tabIndex={-1}>
                        {access === 'closed'
                            ? 'Комната уже закрыта'
                            : access === 'join'
                              ? 'Хотите присоединиться к комнате?'
                              : 'Музыкальная комната'}
                    </h1>
                    {access === 'loading' && <LoadingSkeleton label="Открываем комнату" />}
                    {access === 'join' && (
                        <div className="room-form">
                            <p>По приглашению вы сможете добавлять музыку в общую очередь.</p>
                            <button
                                className="catalog-button"
                                type="button"
                                disabled={pending}
                                onClick={() => void controller.join()}
                            >
                                Присоединиться
                            </button>
                        </div>
                    )}
                    {error && access !== 'closed' && (
                        <p className="room-error" role="alert">
                            {error}
                        </p>
                    )}
                    {access === 'failed' && (
                        <button className="catalog-button" type="button" onClick={controller.retry}>
                            Попробовать ещё раз
                        </button>
                    )}
                    {access === 'closed' || access === 'unavailable' ? (
                        <a className="catalog-button catalog-button--dark" href="/rooms?create=1" data-link>
                            Создать комнату
                        </a>
                    ) : (
                        access !== 'join' && (
                            <a className="catalog-button catalog-button--dark" href="/" data-link>
                                На главную
                            </a>
                        )
                    )}
                </div>
            </section>
        )
    }

    return (
        <section
            className="room-page"
            onClick={event => {
                if (searchOpen && !(event.target as Element | null)?.closest('.room-search--overlay')) {
                    setSearchOpen(false)
                }
            }}
        >
            <header className="room-heading room-heading--with-actions">
                <div>
                    <h1 tabIndex={-1}>{room.title}</h1>
                    <p>
                        {room.guest_count + 1} в комнате
                        <span className="room-heading__output" role={host ? undefined : 'status'}>
                            {host
                                ? 'Звук с вашего устройства'
                                : room.current && !room.playing
                                  ? 'На паузе'
                                  : 'Звук у ведущего'}
                        </span>
                    </p>
                </div>
                <div className="room-toolbar" role="group" aria-label="Действия с комнатой">
                    {host && room.invite && (
                        <button
                            className="catalog-button room-toolbar__button"
                            type="button"
                            onClick={() => modals.open(<Invitation controller={controller} />)}
                        >
                            <Icon name="invite" size={18} />
                            Пригласить друзей
                        </button>
                    )}
                    {host && (
                        <button
                            className="catalog-button catalog-button--dark room-toolbar__button room-toolbar__button--rename"
                            type="button"
                            aria-label="Переименовать"
                            title="Переименовать комнату"
                            onClick={() => {
                                controller.clearError()
                                modals.open(<RenameRoom controller={controller} />)
                            }}
                        >
                            <Icon name="edit" size={17} />
                            <span>Переименовать</span>
                        </button>
                    )}
                    <button
                        className="catalog-button room-toolbar__button room-toolbar__button--exit"
                        type="button"
                        aria-label={host ? 'Завершить комнату' : 'Выйти из комнаты'}
                        onClick={() => {
                            controller.clearError()
                            modals.open(<FinishRoom controller={controller} navigate={navigate} />)
                        }}
                    >
                        <Icon name={host ? 'stop' : 'exit'} size={17} />
                        {host ? 'Завершить' : 'Выйти из комнаты'}
                    </button>
                </div>
            </header>
            {disconnected && (
                <p className="room-message" role="status">
                    Связь с комнатой потеряна. Восстанавливаем соединение…
                </p>
            )}
            {host && playerBusy && (
                <p className="room-message" role="status">
                    Звук комнаты уже воспроизводится в другой вкладке или на другом устройстве.
                </p>
            )}
            {!host && !room.host_online && (
                <p className="room-message" role="status">
                    Ведущий ещё не включил звук.
                </p>
            )}
            {playback?.error && (
                <p className="room-message room-error" role="alert">
                    {playback.error}
                </p>
            )}
            <section className="room-queue" aria-labelledby="room-queue-title">
                <div className="room-queue__heading">
                    <div>
                        <h2 id="room-queue-title">{historyOpen ? 'История прослушивания' : 'Общая очередь'}</h2>
                        {!historyOpen && <span className="room-feedback">{trackCount(room.queue.length)}</span>}
                    </div>
                    <button
                        className="catalog-button catalog-button--dark"
                        type="button"
                        onClick={() => controller.setHistoryOpen(!historyOpen)}
                    >
                        {historyOpen ? 'Очередь' : 'История'}
                    </button>
                </div>
                {!historyOpen && <TrackSearch controller={controller} open={searchOpen} setOpen={setSearchOpen} />}
                {notice && (
                    <p className="room-message room-message--notice" role="status">
                        {notice}
                    </p>
                )}
                {error && !modals.getState().content && (
                    <p className="room-error" role="alert">
                        {error}
                    </p>
                )}
                {historyOpen ? (
                    <RoomHistory controller={controller} />
                ) : room.queue.length ? (
                    <RoomQueue room={room} host={host} disabled={pending || disconnected} controller={controller} />
                ) : (
                    <div className="room-queue__empty">
                        <Icon name="queue" size={22} />
                        <div>
                            <strong>Очередь пуста</strong>
                            <p>Найдите трек и добавьте его в очередь.</p>
                        </div>
                    </div>
                )}
            </section>
        </section>
    )
}
