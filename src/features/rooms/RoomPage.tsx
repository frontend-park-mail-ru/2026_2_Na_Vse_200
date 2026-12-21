import { createElement, useState } from '@navse200/my-react'
import { Modal } from '../../components/modal/Modal.tsx'
import { CopyLinkDialog } from '../../components/modal/CopyLinkDialog.tsx'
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
    return (
        <CopyLinkDialog
            title="Пригласить друзей"
            link={controller.getInvite()}
            description="Отправьте ссылку друзьям. Войти можно с аккаунтом 2une."
            label="Ссылка для гостей"
            copiedButtonLabel="Ссылка скопирована"
        />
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
    const move = (index: number, offset: -1 | 1) => {
        const next = index + offset
        if (disabled || !host || next < 0 || next >= room.queue.length) return
        const order = room.queue.map(item => item.id)
        ;[order[index], order[next]] = [order[next], order[index]]
        void controller.reorder(order, room.revision)
    }

    return (
        <ol className="track-list room-list" aria-label="Общая очередь">
            {room.queue.map((item, index) => (
                <li
                    key={item.id}
                    className={
                        'track-list__item' +
                        (controller.getState().addedItem === item.id ? ' track-list__item--active' : '')
                    }
                >
                    <TrackDetails track={item.track} index={index} />
                    <small className="room-list__author">{item.added_by}</small>
                    {(host || item.can_remove) && (
                        <div className="room-list__actions">
                            {host && (
                                <button
                                    className="room-control"
                                    type="button"
                                    title="Переместить вверх"
                                    aria-label={`Переместить «${item.track.title}» вверх`}
                                    disabled={disabled || index === 0}
                                    onClick={() => move(index, -1)}
                                >
                                    <Icon name="arrowUp" size={18} />
                                </button>
                            )}
                            {host && (
                                <button
                                    className="room-control"
                                    type="button"
                                    title="Переместить вниз"
                                    aria-label={`Переместить «${item.track.title}» вниз`}
                                    disabled={disabled || index === room.queue.length - 1}
                                    onClick={() => move(index, 1)}
                                >
                                    <Icon name="arrowDown" size={18} />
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
