import { moveQueueItem, startQueueDrag } from './queueDrag.ts'
import { inviteQr } from './inviteQr.ts'
import { createElement, useState } from '@navse200/my-react'
import { Modal } from '../../components/modal/Modal.tsx'
import { CopyLinkDialog } from '../../components/modal/CopyLinkDialog.tsx'
import { modals } from '../../components/modal/manager.ts'
import { CatalogSearchField } from '../../components/music/CatalogSearchField.tsx'
import { TrackDetails } from '../../components/music/TrackList.tsx'
import { Icon } from '../../components/ui/Icon.tsx'
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton.tsx'
import type { Track } from '../../types/domain.ts'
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
    const link = controller.getInvite()
    const qrPath = link ? inviteQr(link) : undefined
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
    return (
        <CopyLinkDialog
            title="Пригласить друзей"
            link={link}
            qrPath={qrPath}
            description={
                local
                    ? 'Эта ссылка работает только на этом компьютере. Для входа с телефона откройте сайт по сетевому адресу.'
                    : qrPath
                      ? 'Наведите камеру на QR-код или скопируйте ссылку. Для входа нужен аккаунт 2une.'
                      : 'Скопируйте ссылку для входа в комнату.'
            }
            label="Ссылка для гостей"
            copiedButtonLabel="Ссылка скопирована"
        />
    )
}

function TrackSearch({ controller, setOpen }: { controller: RoomController; setOpen: (open: boolean) => void }) {
    const { searchStatus, searchError, results, query } = controller.getState()
    const showResults = Boolean(query.trim())
    const { disconnected, notice } = controller.getState()
    const close = () => {
        setOpen(false)
        requestAnimationFrame(() => document.getElementById('room-add-toggle')?.focus())
    }
    return (
        <aside
            className="room-search room-search--overlay"
            aria-label="Поиск музыки"
            onKeyDown={event => {
                if (event.key === 'Tab' && getComputedStyle(event.currentTarget as HTMLElement).position === 'fixed') {
                    const panel = event.currentTarget as HTMLElement
                    const targets = panel.querySelectorAll<HTMLElement>(
                        'button:not(:disabled), input:not(:disabled), a[href]',
                    )
                    const first = targets[0]
                    const last = targets[targets.length - 1]
                    if (event.shiftKey && event.target === first) {
                        event.preventDefault()
                        last?.focus()
                    } else if (!event.shiftKey && event.target === last) {
                        event.preventDefault()
                        first?.focus()
                    }
                }
                if (event.key === 'Escape') {
                    event.preventDefault()
                    close()
                }
            }}
        >
            <div className="room-search__heading">
                <h2>Добавить трек</h2>
                <button type="button" className="room-control" aria-label="Закрыть поиск" onClick={close}>
                    <Icon name="close" size={20} />
                </button>
            </div>
            <CatalogSearchField
                query={query}
                onChange={value => {
                    controller.search(value)
                }}
                placeholder="Найти трек в каталоге"
                label="Найти трек в каталоге"
            />
            {disconnected && (
                <p className="room-feedback" role="status">
                    Восстанавливаем соединение…
                </p>
            )}
            {notice && !disconnected && (
                <p className="room-feedback" role="status">
                    {notice}
                </p>
            )}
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
                                <RoomAddTrack key={track.id} controller={controller} track={track} fromSearch />
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </aside>
    )
}

function RoomAddTrack({
    controller,
    track,
    fromSearch = false,
}: {
    controller: RoomController
    track: Track
    fromSearch?: boolean
}) {
    const { pending, disconnected, cooldown, room } = controller.getState()
    const added = room?.queue.some(item => item.track.id === track.id)
    const disabled = pending || disconnected || cooldown > 0
    const selectable = fromSearch && !disabled
    const add = () => void controller.add(track, fromSearch)

    return (
        <li
            className={'track-list__item' + (selectable ? ' room-list__item--selectable' : '')}
            tabIndex={fromSearch ? -1 : undefined}
            onClick={event => {
                if (selectable && !(event.target as Element).closest('button')) add()
            }}
        >
            <div className="room-add__details">
                <TrackDetails track={track} />
                {added && (
                    <small className="room-added">
                        <Icon name="check" size={14} /> В очереди
                    </small>
                )}
            </div>
            <button
                className="catalog-button catalog-button--dark room-add"
                type="button"
                disabled={disabled}
                aria-label={cooldown ? `Подождите ${cooldown} с` : `Добавить «${track.title}» в очередь`}
                onClick={add}
            >
                {cooldown ? `Через ${cooldown} с` : added ? 'Ещё раз' : 'Добавить'}
            </button>
        </li>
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
                        <RoomAddTrack key={item.id} controller={controller} track={item.track} />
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
    const canPlay = host && room.has_lease && !disabled
    const move = (index: number, offset: -1 | 1) => {
        const next = index + offset
        if (disabled || !host || next < 0 || next >= room.queue.length) return
        const order = moveQueueItem(
            room.queue.map(item => item.id),
            index,
            next,
        )
        void controller.reorder(order, room.revision)
    }

    return (
        <ol className="track-list room-list" aria-live="polite" aria-label="Общая очередь">
            {room.queue.map((item, index) => (
                <li
                    key={item.id}
                    className={
                        'track-list__item' +
                        (canPlay ? ' room-list__item--selectable' : '') +
                        (controller.getState().addedItem === item.id ? ' track-list__item--active' : '')
                    }
                    onClick={event => {
                        if (canPlay && !(event.target as Element).closest('button')) void controller.playQueued(item.id)
                    }}
                >
                    <TrackDetails
                        track={item.track}
                        index={index}
                        onSelect={canPlay ? () => void controller.playQueued(item.id) : undefined}
                    />
                    <small className="room-list__author">{item.added_by}</small>
                    {(host || item.can_remove) && (
                        <div className="room-list__actions">
                            {host && room.queue.length > 1 && (
                                <button
                                    type="button"
                                    className="room-control room-list__handle"
                                    aria-label={`Перетащить «${item.track.title}». Стрелки вверх и вниз меняют позицию.`}
                                    title="Перетащите трек или используйте стрелки"
                                    disabled={disabled}
                                    onPointerDown={event => startQueueDrag(event, controller, index)}
                                    onKeyDown={event => {
                                        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                                        event.preventDefault()
                                        move(index, event.key === 'ArrowUp' ? -1 : 1)
                                    }}
                                >
                                    <Icon name="grip" size={19} />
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
    roomPlaybackSelected,
    onSelectRoomPlayback,
    navigate,
}: {
    host: boolean
    controller: RoomController
    roomPlaybackSelected: boolean
    onSelectRoomPlayback: () => void
    navigate: (url: string) => void
}) {
    const [searchOpen, setSearchOpen] = useState(false)
    const [more, setMore] = useState(false)
    const openSearch = () => {
        controller.clearError()
        controller.setHistoryOpen(false)
        setSearchOpen(true)
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.room-search input')?.focus())
    }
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
                if (more && !(event.target as Element)?.closest('.room-more')) setMore(false)
            }}
        >
            <header className="room-heading room-heading--with-actions">
                <div>
                    <h1 tabIndex={-1}>{room.title}</h1>
                    <p>
                        {host ? 'Ведущий' : 'Гость'} · {room.guest_count + 1} в комнате
                        <span className="room-heading__output" role={host ? undefined : 'status'}>
                            {room.current && !room.playing
                                ? 'На паузе'
                                : host
                                  ? 'Звук с вашего устройства'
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
                    <div
                        className="room-more"
                        onKeyDown={event => {
                            if (event.key === 'Escape') {
                                setMore(false)
                                document.getElementById('room-more-toggle')?.focus()
                            }
                        }}
                    >
                        <button
                            type="button"
                            id="room-more-toggle"
                            aria-label="Ещё"
                            aria-expanded={more ? 'true' : 'false'}
                            className="catalog-button catalog-button--dark room-toolbar__button"
                            onClick={() => setMore(!more)}
                        >
                            <Icon name="more" size={20} />
                        </button>
                        {more && (
                            <div className="room-more__panel">
                                {host && (
                                    <button
                                        className="catalog-button catalog-button--dark room-toolbar__button room-toolbar__menu-item"
                                        type="button"
                                        aria-label="Переименовать"
                                        title="Переименовать комнату"
                                        onClick={() => {
                                            setMore(false)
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
                                        setMore(false)
                                        controller.clearError()
                                        modals.open(<FinishRoom controller={controller} navigate={navigate} />)
                                    }}
                                >
                                    <Icon name={host ? 'stop' : 'exit'} size={17} />
                                    {host ? 'Завершить' : 'Выйти из комнаты'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>
            {disconnected && (
                <p className="room-message" role="status">
                    Связь с комнатой потеряна. Восстанавливаем соединение…
                </p>
            )}
            {!disconnected && host && playerBusy && (
                <p className="room-message" role="status">
                    Управление плеером открыто в другой вкладке или на другом устройстве. Закройте её, чтобы управлять
                    музыкой здесь.
                </p>
            )}
            {!disconnected && !host && !room.host_online && (
                <p className="room-message" role="status">
                    Ведущий ещё не включил звук.
                </p>
            )}
            {playback?.error && (
                <p className="room-message room-error" role="alert">
                    {playback.error}
                </p>
            )}
            <section className="room-now" aria-label="Воспроизведение">
                <div className="room-now__status">
                    {room.current ? (room.playing ? 'Сейчас играет' : 'На паузе') : 'Сейчас ничего не играет'}
                </div>
                {room.current && <TrackDetails track={room.current.track} />}
                {!host && <p>Добавляйте треки в общую очередь. Воспроизведением управляет ведущий.</p>}
            </section>
            <div className={searchOpen ? 'room-workspace room-workspace--search' : 'room-workspace'}>
                <section className="room-queue" aria-label="Треки комнаты">
                    <div className="room-queue__heading">
                        <div className="room-tabs" role="group" aria-label="Список треков">
                            <button
                                type="button"
                                aria-pressed={historyOpen ? 'false' : 'true'}
                                onClick={() => controller.setHistoryOpen(false)}
                            >
                                Очередь · {room.queue.length}
                            </button>
                            <button
                                type="button"
                                aria-pressed={historyOpen ? 'true' : 'false'}
                                onClick={() => controller.setHistoryOpen(true)}
                            >
                                История
                            </button>
                        </div>
                        <button
                            id="room-add-toggle"
                            type="button"
                            className="catalog-button"
                            disabled={disconnected}
                            aria-expanded={searchOpen ? 'true' : 'false'}
                            onClick={openSearch}
                        >
                            Добавить трек
                        </button>
                    </div>
                    {!roomPlaybackSelected && (!host || room.current || room.queue.length > 0) && (
                        <div className="room-actions">
                            <button
                                className="catalog-button catalog-button--dark"
                                type="button"
                                disabled={host && (pending || disconnected || !room.has_lease)}
                                onClick={host ? () => void controller.play() : onSelectRoomPlayback}
                            >
                                {host
                                    ? room.current
                                        ? 'Продолжить в комнате'
                                        : 'Включить очередь комнаты'
                                    : 'Плеер комнаты'}
                            </button>
                        </div>
                    )}
                    {notice && !searchOpen && (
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
                            <Icon name="queue" size={24} />
                            <strong>Очередь пуста</strong>
                            <p>Добавьте музыку, которую хотите послушать вместе.</p>
                            <button
                                type="button"
                                className="catalog-button catalog-button--dark"
                                disabled={disconnected}
                                onClick={openSearch}
                            >
                                Добавить первый трек
                            </button>
                        </div>
                    )}
                </section>
                {searchOpen && <TrackSearch controller={controller} setOpen={setSearchOpen} />}
            </div>
        </section>
    )
}
