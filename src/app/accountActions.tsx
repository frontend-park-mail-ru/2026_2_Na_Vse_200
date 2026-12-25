import { createElement } from '@navse200/my-react'
import { modals } from '../components/modal/manager.ts'
import { LogoutDialog } from '../components/profile/LogoutDialog.tsx'
import type { VanillaRouter } from '../shared/lib/VanillaRouter.ts'
import { connectionAvailable } from '../shared/offline/network.ts'
import type { User } from '../types/domain.ts'
import type { createSession } from './session.ts'

export function createAccountActions(
    session: ReturnType<typeof createSession>,
    router: VanillaRouter,
    resetMusic: () => void,
) {
    let notice = ''

    const authenticated = (user: User) => {
        const next = router.getCurrentUrl().searchParams.get('next')
        resetMusic()
        session.setUser(user)
        notice = ''
        const canResume =
            next &&
            (['/profile', '/profile/music-portrait', '/library', '/favorites', '/rooms'].includes(next) ||
                /^\/playlists\/[^/?#]+$/.test(next) ||
                /^\/rooms\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}(?:\/host)?$/i.test(next))
        router.navigate(canResume ? next : '/')
    }

    const closeAccount = (message: string, path = '/login') => {
        resetMusic()
        session.clear()
        modals.close()
        notice = message
        router.navigate(path, { replace: true })
    }

    const signOut = async () => {
        if (!connectionAvailable()) throw new Error('Для выхода из аккаунта подключитесь к интернету.')
        if (!(await session.signOut())) {
            throw new Error(session.getState().error || 'Не удалось выйти из аккаунта. Попробуйте ещё раз.')
        }
        resetMusic()
        modals.close()
        notice = ''
        router.navigate('/', { replace: true })
    }

    return {
        getNotice: () => notice,
        authenticated,
        registered: (user: User) => {
            resetMusic()
            session.setUser(user)
            router.navigate('/profile')
        },
        closeAccount,
        updateUser: session.setUser,
        expired: () => closeAccount('Сессия истекла. Войдите снова.', '/login?next=/profile'),
        confirmSignOut: () => modals.open(<LogoutDialog onConfirm={signOut} />),
    }
}

