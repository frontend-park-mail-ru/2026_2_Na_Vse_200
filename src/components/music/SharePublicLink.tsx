import { createElement, useState } from '@navse200/my-react'
import { CopyLinkDialog } from '../modal/CopyLinkDialog.tsx'
import { modals } from '../modal/manager.ts'
import { Icon } from '../ui/Icon.tsx'
import './SharePublicLink.scss'

export function SharePublicLink({
    path,
    title = 'Поделиться',
    copyDirectly = false,
}: {
    path: string
    title?: string
    copyDirectly?: boolean
}) {
    const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
    const url = new URL(path, window.location.origin).href
    const label = status === 'copied' ? 'Скопировано' : 'Поделиться'

    const share = async () => {
        if (!copyDirectly) {
            modals.open(<CopyLinkDialog title={title} link={url} />)
            return
        }
        try {
            await navigator.clipboard.writeText(url)
            setStatus('copied')
        } catch {
            setStatus('manual')
        }
    }

    return (
        <div className={copyDirectly ? 'share-link' : undefined}>
            <button
                type="button"
                className={copyDirectly ? 'share-link__button' : 'catalog-button'}
                aria-label={label}
                onClick={share}
            >
                {copyDirectly && status !== 'copied' && <Icon name="share" />}
                {copyDirectly && status === 'copied' && (
                    <svg
                        className="share-link__icon"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        aria-hidden="true"
                    >
                        <path d="m5 12 4 4L19 6" />
                    </svg>
                )}
                {copyDirectly ? <span role="status">{label}</span> : label}
            </button>
            {status === 'manual' && (
                <p className="share-link__message" role="status">
                    Скопируйте ссылку вручную: <span>{url}</span>
                </p>
            )}
        </div>
    )
}
