import { LoadingSkeleton } from '../components/ui/LoadingSkeleton.tsx'
import { createElement } from '@navse200/my-react'
import type { Child } from '@navse200/my-react'
import { AppLayout } from '../components/layout/AppLayout.tsx'
import type { AppLayoutProps } from '../components/layout/AppLayout.types.ts'
import { ModalHost } from '../components/modal/ModalHost.tsx'
import type { SessionState } from './session.ts'

interface Props {
    layout: AppLayoutProps
    sessionStatus: SessionState['status']
    needsSession: boolean
    offline: boolean
    onRetry: () => void
    importMessage: string
    importFailed: boolean
    onRetryImport: () => void
    favoritesError: string
    onRetryFavorites: () => void
    children?: Child
}

export function AppShell({
    layout,
    sessionStatus,
    needsSession,
    offline,
    onRetry,
    importMessage,
    importFailed,
    onRetryImport,
    favoritesError,
    onRetryFavorites,
    children,
}: Props) {
    let content: Child = <AppLayout {...layout}>{children}</AppLayout>
    if (needsSession) {
        if (sessionStatus === 'error') {
            content = (
                <main className="session-loading" role="alert">
                    <p>{layout.sessionError}</p>
                    <button type="button" onClick={onRetry}>
                        Попробовать ещё раз
                    </button>
                </main>
            )
        } else if (sessionStatus === 'idle' || sessionStatus === 'loading') {
            content = (
                <main className="session-loading">
                    <LoadingSkeleton label="Проверяем сессию" />
                </main>
            )
        }
    }

    return (
        <div className="application">
            {offline ? (
                <div className="offline-banner" role="status">
                    Нет соединения. Доступны сохранённые экраны; вход и изменения требуют интернета.
                    <button className="offline-banner__retry" type="button" onClick={onRetry}>
                        Проверить соединение
                    </button>
                </div>
            ) : null}
            {content}
            {importMessage && (
                <div className="favorites-error" role="status">
                    {importMessage}
                    {importFailed && (
                        <button className="favorites-error__retry" type="button" onClick={onRetryImport}>
                            Повторить
                        </button>
                    )}
                </div>
            )}
            {favoritesError ? (
                <div className="favorites-error" role="alert">
                    {favoritesError}
                    <button className="favorites-error__retry" type="button" onClick={onRetryFavorites}>
                        Повторить
                    </button>
                </div>
            ) : null}
            <ModalHost />
        </div>
    )
}
