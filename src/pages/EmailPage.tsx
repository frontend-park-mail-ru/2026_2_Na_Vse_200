import { waitForEmail } from './emailTabs.ts'
import { createElement, useState } from '@navse200/my-react'
import { requestJson } from '../shared/api/request.ts'
import { Icon } from '../components/ui/Icon.tsx'
import { FormField } from '../components/ui/FormField.tsx'

const titles = {
    'verify-email': 'Подтверждение почты',
    'forgot-password': 'Забыли пароль?',
    'reset-password': 'Новый пароль',
}

export type EmailMode = keyof typeof titles

interface EmailPageProps {
    mode: EmailMode
    initialEmail: string
    onBack: (email: string) => void
}

export function EmailPage({ mode, initialEmail, onBack }: EmailPageProps) {
    const [error, setError] = useState('')
    const [address, setAddress] = useState(initialEmail)
    const [busy, setBusy] = useState(false)
    const [done, setDone] = useState(false)
    const [resendAt, setResendAt] = useState(0)
    const [sentAgain, setSentAgain] = useState(false)
    const [invalidLink, setInvalidLink] = useState(false)
    const forgot = mode === 'forgot-password'
    const reset = mode === 'reset-password'
    const heading = forgot ? 'Проверьте почту' : reset ? 'Пароль изменён' : 'Почта подтверждена'
    const hint = forgot
        ? 'Укажите адрес, который вы подтвердили в профиле. На него придёт ссылка для смены пароля.'
        : reset
          ? 'Используйте минимум 8 символов, включая букву и цифру.'
          : 'Подтвердите адрес, чтобы восстанавливать пароль по почте.'
    const missingLink = !forgot && !done && !/^#[a-f0-9]{64}$/.test(window.location.hash)
    const cooldown = () => {
        const until = Date.now() + 60000
        setResendAt(until)
        window.setTimeout(() => setResendAt(current => (current === until ? 0 : current)), 60000)
    }
    const submit = async (event?: SubmitEvent) => {
        event?.preventDefault()
        if (busy) return
        const data = event ? new FormData(event.currentTarget as HTMLFormElement) : new FormData()
        const password = String(data.get('password') ?? '')
        const email = String(data.get('email') ?? address).trim()
        if (forgot && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setError('Введите адрес в формате name@example.ru')
            return
        }
        if (
            reset &&
            (!/\p{L}/u.test(password) ||
                !/\p{Nd}/u.test(password) ||
                Array.from(password.trim()).length < 8 ||
                new TextEncoder().encode(password.trim()).length > 72)
        ) {
            setError('Используйте от 8 символов с буквой и цифрой, максимум 72 байта.')
            return
        }
        if (reset && password !== data.get('repeat')) {
            setError('Пароли не совпадают. Повторите новый пароль.')
            return
        }
        setBusy(true)
        setError('')
        const path = forgot ? 'password/forgot' : reset ? 'password/reset' : 'email/verify'
        try {
            const { response } = await requestJson('/auth/' + path, {
                method: 'POST',
                body: JSON.stringify(
                    forgot ? { email } : { token: window.location.hash.slice(1), new_password: password },
                ),
            })
            if (response.status === 429) return setError('Слишком много попыток. Попробуйте через час.')
            if (response.status === 422) return setError('Нужно от 8 символов с буквой и цифрой, максимум 72 байта.')
            if (response.status === 400 && forgot) return setError('Проверьте адрес электронной почты.')
            if (response.status === 400 && !forgot) setInvalidLink(true)
            if (!response.ok) {
                setError(
                    response.status === 400 && !forgot
                        ? 'Ссылка уже использована или устарела.'
                        : 'Запрос не выполнен. Попробуйте позже.',
                )
                return
            }
            if (forgot) {
                waitForEmail('reset-password')
                setAddress(email)
                setSentAgain(done)
                cooldown()
            } else history.replaceState(history.state, '', window.location.pathname)
            setDone(true)
        } catch {
            setError('Проверьте подключение и повторите попытку.')
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="auth-page__recovery">
            <div
                className={done && !forgot ? 'auth-page__symbol auth-page__symbol--success' : 'auth-page__symbol'}
                aria-hidden="true"
            >
                <Icon name={done && !forgot ? 'check' : reset ? 'padlock' : 'envelope'} size={29} />
            </div>
            <h1 className="auth-page__title" id="login-title" aria-live="polite">
                {done ? heading : titles[mode]}
            </h1>
            {missingLink || invalidLink ? (
                <p className="auth-page__hint" role="alert">
                    {missingLink ? 'Откройте полную ссылку из письма.' : 'Ссылка уже использована или устарела.'}
                    {reset
                        ? ' Запросите новую ссылку для смены пароля.'
                        : ' Войдите в профиль и запросите новое письмо для подтверждения.'}
                </p>
            ) : done ? (
                <div role="status" className="auth-page__hint">
                    {forgot ? (
                        <p>
                            Если почта подтверждена в профиле, ссылка для смены пароля придёт на
                            <strong className="auth-page__recipient">{address}</strong>
                            Ссылка действует 30 минут. Проверьте папку «Спам». Если вы ещё не подтвердили адрес, сначала
                            откройте письмо о регистрации или запросите его в профиле.
                        </p>
                    ) : reset ? (
                        'Войдите с новым паролем.'
                    ) : (
                        'Теперь вы можете восстановить пароль по почте.'
                    )}
                </div>
            ) : (
                <form className="auth-page__form" onSubmit={submit} noValidate>
                    <p className="auth-page__hint">{hint}</p>
                    {forgot && (
                        <FormField
                            idPrefix="recovery"
                            name="email"
                            type="email"
                            label="Электронная почта"
                            autoComplete="email"
                            placeholder="name@example.ru"
                            value={address}
                            disabled={busy}
                            onInput={(event: Event) => {
                                setAddress((event.target as HTMLInputElement).value)
                                if (error) setError('')
                            }}
                        />
                    )}
                    {reset && (
                        <FormField
                            idPrefix="reset"
                            name="password"
                            label="Новый пароль"
                            type="password"
                            autoComplete="new-password"
                            disabled={busy}
                        />
                    )}
                    {reset && (
                        <FormField
                            idPrefix="reset"
                            name="repeat"
                            label="Повторите пароль"
                            type="password"
                            autoComplete="new-password"
                            disabled={busy}
                        />
                    )}
                    <p className="auth-page__feedback" role="alert">
                        {error}
                    </p>
                    <button className="auth-page__submit" type="submit" disabled={busy}>
                        {busy
                            ? 'Подождите…'
                            : forgot
                              ? 'Получить ссылку'
                              : reset
                                ? 'Сохранить пароль'
                                : 'Подтвердить почту'}
                    </button>
                </form>
            )}
            {forgot && done && (
                <div className="auth-page__retry">
                    <p role="status" className="auth-page__hint">
                        {sentAgain && !error ? 'Запрос повторён. Откройте самое свежее письмо.' : ''}
                    </p>
                    <p role="alert" className="auth-page__feedback">
                        {error}
                    </p>
                    <button
                        className="auth-page__submit"
                        type="button"
                        disabled={busy || resendAt > Date.now()}
                        onClick={() => void submit()}
                    >
                        {busy
                            ? 'Отправляем…'
                            : resendAt > Date.now()
                              ? 'Повторить можно через минуту'
                              : 'Отправить ещё раз'}
                    </button>
                </div>
            )}
            {forgot && done && (
                <button
                    className="auth-page__action"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                        setDone(false)
                        setError('')
                        setSentAgain(false)
                        requestAnimationFrame(() => document.getElementById('recovery-email')?.focus())
                    }}
                >
                    Указать другую почту
                </button>
            )}
            {reset && (invalidLink || missingLink) && (
                <a className="auth-page__submit" href="/forgot-password">
                    Запросить новую ссылку
                </a>
            )}
            {!forgot && !reset && (
                <a
                    className={done || invalidLink || missingLink ? 'auth-page__submit' : 'auth-page__action'}
                    href="/profile"
                >
                    Перейти в профиль
                </a>
            )}
            <button
                type="button"
                className={done && reset ? 'auth-page__submit' : 'auth-page__action'}
                disabled={busy}
                onClick={() => onBack(address)}
            >
                {!(done && reset) && <Icon name="arrowBack" size={18} />}
                {done && reset ? 'Войти с новым паролем' : 'Вернуться ко входу'}
            </button>
        </div>
    )
}
