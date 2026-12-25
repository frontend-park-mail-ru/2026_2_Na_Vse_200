import { sendVerification } from './email.ts'
import { createElement, useState } from '@navse200/my-react'
import { UserAvatar } from '../components/profile/UserAvatar.tsx'
import { Icon } from '../components/ui/Icon.tsx'
import { EditProfileDialog } from '../components/profile/EditProfileDialog.tsx'
import { AccountDialog } from '../components/profile/AccountDialog.tsx'
import { modals } from '../components/modal/manager.ts'
import type { AccountAction, User } from '../features/profile/types.ts'
import type { ProfilePageProps } from './ProfilePage.types.ts'
import './ProfilePage.scss'

export const ProfilePage = ({
    user,
    onUserUpdated,
    onSessionExpired,
    onAccountClosed,
    onLogout,
    authAction,
}: ProfilePageProps) => {
    const [notice, setNotice] = useState('')

    const edit = () => {
        setNotice('')
        modals.open(
            <EditProfileDialog user={user} onSaved={saved} onUpdated={onUserUpdated} onExpired={onSessionExpired} />,
        )
    }

    const saved = (updated: User) => {
        onUserUpdated(updated)
        setNotice('Профиль сохранён')
    }

    const openAccount = (action: AccountAction) => {
        setNotice('')
        const done = (updated?: User) => {
            if (action === 'delete' || (action === 'password' && !updated)) {
                onAccountClosed(action === 'delete' ? 'Аккаунт удалён.' : 'Пароль изменён. Войдите с новым паролем.')
                return
            }
            if (updated && updated.email !== user.email) {
                onUserUpdated({ ...updated, email_verified: false, emailNotice: '' })
                void resend()
                return
            }
            if (updated) onUserUpdated(updated)
            setNotice(action === 'password' ? 'Пароль изменён' : 'E-mail изменён')
        }
        modals.open(<AccountDialog action={action} user={user} onSuccess={done} onExpired={onSessionExpired} />)
    }
    const [remaining, setRemaining] = useState(0)
    const resend = async () => {
        setRemaining(60)
        const until = Date.now() + 60000
        const timer = window.setInterval(() => {
            const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000))
            setRemaining(seconds)
            if (!seconds) window.clearInterval(timer)
        }, 1000)
        setNotice(await sendVerification())
    }
    const editEmail = () => openAccount('email')
    const editPassword = () => openAccount('password')
    const removeAccount = () => openAccount('delete')

    return (
        <section className="profile-page" aria-labelledby="profile-title">
            <h1 id="profile-title">Профиль</h1>
            <div className="profile-page__hero">
                <UserAvatar src={user.avatar_url} className="profile-page__avatar" />
                <h2 className="profile-page__name">{user.display_name}</h2>
                <div className="profile-page__hero-actions">
                    <button className="profile-button" type="button" onClick={edit} disabled={authAction}>
                        Редактировать
                    </button>
                    <a className="profile-button profile-button--statistics" href="/profile/music-portrait" data-link>
                        <Icon name="chart" size={22} />
                        Статистика
                    </a>
                </div>
            </div>
            <p className="profile-page__notice" role="status">
                {notice || user.emailNotice}
            </p>
            <section className="profile-page__account" aria-labelledby="profile-account-title">
                <h2 id="profile-account-title">Аккаунт</h2>
                <dl className="profile-page__details">
                    <div className="profile-page__row">
                        <dt>E-mail</dt>
                        <dd className="profile-page__value">
                            <div className="profile-page__email">
                                <span>{user.email}</span>
                                <span
                                    className={
                                        user.email_verified ? 'email-state email-state--verified' : 'email-state'
                                    }
                                >
                                    <Icon name={user.email_verified ? 'check' : 'envelope'} size={16} />
                                    {user.email_verified === undefined
                                        ? 'Статус недоступен'
                                        : user.email_verified
                                          ? 'Почта подтверждена'
                                          : 'Почта не подтверждена'}
                                </span>
                                {user.email_verified === false && (
                                    <div className="profile-page__verify">
                                        <p>
                                            Подтвердите адрес по ссылке из письма, чтобы восстановить доступ, если
                                            забудете пароль.
                                        </p>
                                        <button
                                            type="button"
                                            className="profile-page__resend"
                                            disabled={remaining > 0 || authAction}
                                            onClick={resend}
                                        >
                                            {remaining
                                                ? 'Повторить через ' + remaining + ' с'
                                                : 'Отправить письмо ещё раз'}
                                        </button>
                                    </div>
                                )}
                            </div>
                            <button
                                className="profile-page__link"
                                type="button"
                                onClick={editEmail}
                                disabled={authAction}
                            >
                                Изменить
                            </button>
                        </dd>
                    </div>
                    <div className="profile-page__row">
                        <dt>Пароль</dt>
                        <dd className="profile-page__value">
                            <span role="img" aria-label="Пароль скрыт">
                                ••••••••••••
                            </span>
                            <button
                                className="profile-page__link"
                                type="button"
                                onClick={editPassword}
                                disabled={authAction}
                            >
                                Сменить пароль
                            </button>
                        </dd>
                    </div>
                </dl>
                <div className="profile-page__actions">
                    <button className="profile-button" type="button" onClick={onLogout} disabled={authAction}>
                        {authAction ? 'Выходим…' : 'Выйти из аккаунта'}
                    </button>
                    <button
                        className="profile-button profile-button--delete"
                        type="button"
                        onClick={removeAccount}
                        disabled={authAction}
                    >
                        Удалить аккаунт
                    </button>
                </div>
            </section>
        </section>
    )
}
