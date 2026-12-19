import { createElement, useState } from '@navse200/my-react'
import { Sidebar } from '../sidebar/Sidebar.tsx'
import { Player } from '../player/Player.tsx'
import { UserAvatar } from '../profile/UserAvatar.tsx'
import type { AppLayoutProps } from './AppLayout.types.ts'
import './AppLayout.scss'

export function AppLayout({
    route,
    user,
    onTrackSelect,
    tracks,
    activeTrack,
    roomPlayer,
    sessionError,
    player,
    playlists,
    favoriteCount,
    playlistId,
    onCreatePlaylist,
    children,
}: AppLayoutProps) {
    const inRoom = route.startsWith('room-')
    const showPlayer = Boolean(roomPlayer || (!inRoom && activeTrack))
    const [queueOpen, setQueueOpen] = useState(false)
    if (route === 'signup' || route === 'login' || route === 'not-found') {
        return (
            <main className="application__content" id="main-content" tabIndex={-1}>
                {children}
            </main>
        )
    }
    return (
        <div
            className={showPlayer ? 'app-shell application__layout' : 'app-shell application__layout app-shell--guest'}
            onClick={event => {
                if (!(event.target as Element | null)?.closest('.player__queue-panel, .player__queue-button'))
                    setQueueOpen(false)
            }}
            onKeyDown={event => {
                if (event.key === 'Escape') setQueueOpen(false)
            }}
        >
            <button
                className="app-shell__skip-link"
                type="button"
                onClick={() => document.getElementById('main-content')?.focus()}
            >
                К содержимому
            </button>
            <Sidebar
                className="app-shell__sidebar"
                route={route}
                user={user}
                playlists={playlists}
                favoriteCount={favoriteCount}
                playlistId={playlistId}
                onCreate={onCreatePlaylist}
            />
            <div className="app-shell__main-column">
                {!user && !inRoom && (
                    <nav className="app-shell__auth" aria-label="Аккаунт">
                        <a className="app-shell__auth-link" href="/login" data-link>
                            Войти
                        </a>
                        <a className="app-shell__auth-link app-shell__auth-link--signup" href="/signup" data-link>
                            Зарегистрироваться
                        </a>
                    </nav>
                )}
                <nav className="app-shell__mobile-nav" aria-label="Навигация">
                    <a href="/" data-link aria-current={route === 'home' ? 'page' : undefined}>
                        Главная
                    </a>
                    <a href="/search" data-link aria-current={route === 'search' ? 'page' : undefined}>
                        Поиск
                    </a>
                    <a
                        href="/library"
                        data-link
                        aria-current={['library', 'playlist', 'favorites'].includes(route) ? 'page' : undefined}
                    >
                        Медиатека
                    </a>
                    <a
                        href="/rooms"
                        data-link
                        aria-label="Музыкальная комната"
                        aria-current={inRoom || route === 'rooms' ? 'page' : undefined}
                    >
                        Комната
                    </a>
                    <a
                        href={user ? '/profile' : '/login'}
                        data-link
                        aria-label={user ? 'Открыть профиль' : 'Войти в аккаунт'}
                        aria-current={route === 'profile' || route === 'music-portrait' ? 'page' : undefined}
                    >
                        <UserAvatar src={user?.avatar_url} />
                    </a>
                </nav>
                <main className="app-shell__content" id="main-content" tabIndex={-1}>
                    {children}
                </main>
                {sessionError ? (
                    <p className="app-shell__session-error" role="alert">
                        {sessionError}
                    </p>
                ) : null}
            </div>
            {showPlayer && (
                <Player
                    player={roomPlayer ? undefined : player}
                    className="app-shell__player"
                    track={roomPlayer ? roomPlayer.track : activeTrack}
                    room={roomPlayer?.options}
                    tracks={tracks}
                    onTrackSelect={onTrackSelect}
                    queueOpen={queueOpen}
                    onQueueToggle={() => setQueueOpen(!queueOpen)}
                    onQueueClose={() => setQueueOpen(false)}
                />
            )}
        </div>
    )
}
