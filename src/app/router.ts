import { VanillaRouter } from '../shared/lib/VanillaRouter.ts'
import { albumHref } from '../features/music/catalog.ts'
import { ARTIST_ROUTE } from '../features/artist/route.ts'

const routes = {
    '/': 'home',
    '/profile': 'profile',
    '/profile/music-portrait': 'music-portrait',
    '/signup': 'signup',
    '/verify-email': 'verify-email',
    '/forgot-password': 'forgot-password',
    '/reset-password': 'reset-password',
    '/login': 'login',
    [ARTIST_ROUTE.path]: ARTIST_ROUTE.name,
    '/albums/:id': 'album',
    '/albums/:id/track/:trackId': 'album',
    '/search': 'search',
    '/library': 'library',
    '/playlists/:id': 'playlist',
    '/shared/playlists/:token': 'shared-playlist',
    '/favorites': 'favorites',
    '/rooms': 'rooms',
    '/rooms/:id/host': 'room-host',
    '/rooms/:id': 'room-guest',
    '*': 'not-found',
} as const

type AppRoute = (typeof routes)[keyof typeof routes]

const routeMeta: Record<AppRoute, { title: string; needsSession: boolean }> = {
    home: { title: 'Главная', needsSession: false },
    profile: { title: 'Профиль', needsSession: true },
    'music-portrait': { title: 'Музыкальный портрет', needsSession: true },
    artist: { title: ARTIST_ROUTE.title, needsSession: true },
    album: { title: 'Альбом', needsSession: true },
    search: { title: 'Поиск', needsSession: true },
    library: { title: 'Медиатека', needsSession: true },
    playlist: { title: 'Плейлист', needsSession: true },
    'shared-playlist': { title: 'Плейлист по ссылке', needsSession: false },
    favorites: { title: 'Избранное', needsSession: true },
    rooms: { title: 'Музыкальная комната', needsSession: true },
    'room-host': { title: 'Музыкальная комната', needsSession: true },
    'room-guest': { title: 'Музыкальная комната', needsSession: true },
    'verify-email': { title: 'Подтверждение почты', needsSession: false },
    'forgot-password': { title: 'Восстановление пароля', needsSession: false },
    'reset-password': { title: 'Новый пароль', needsSession: false },
    login: { title: 'Вход', needsSession: false },
    signup: { title: 'Регистрация', needsSession: false },
    'not-found': { title: 'Страница не найдена', needsSession: false },
}

export function replaceTrack(router: VanillaRouter, trackId: string | undefined) {
    const { url, route, id } = getAppLocation(router)
    if (route === 'album') url.pathname = albumHref(id)
    if (trackId) url.searchParams.set('track', trackId)
    else url.searchParams.delete('track')
    if (['verify-email', 'reset-password'].includes(route)) return
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.href)
}

export const createAppRouter = () => new VanillaRouter({ routes })

export function getAppLocation(router: VanillaRouter) {
    const url = router.getCurrentUrl()
    const match = router.findRoute(url.pathname)
    const route = match && Object.hasOwn(routeMeta, match.value) ? (match.value as AppRoute) : 'not-found'
    return {
        route,
        url,
        id: match?.params.id ?? match?.params.token ?? '',
        trackId: url.searchParams.get('track') || match?.params.trackId,
        ...routeMeta[route],
    }
}


