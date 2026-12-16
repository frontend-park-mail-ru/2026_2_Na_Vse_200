import { createElement, useState } from '@navse200/my-react'
import './SharePublicLink.scss'

export function SharePublicLink({ path }: { path: string }) {
    const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
    const url = new URL(path, window.location.origin).href

    const share = async () => {
        try {
            await navigator.clipboard.writeText(url)
            setStatus('copied')
        } catch {
            setStatus('manual')
        }
    }

    return (
        <div className="share-link">
            <button type="button" className="share-link__button" onClick={share}>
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
                    <path d={status === 'copied' ? 'm5 12 4 4L19 6' : 'M7 17 17 7M7 7h10v10'} />
                </svg>
                <span role="status">{status === 'copied' ? 'Скопировано' : 'Поделиться'}</span>
            </button>
            {status === 'manual' && (
                <p className="share-link__message" role="status">
                    Скопируйте ссылку вручную: <span>{url}</span>
                </p>
            )}
        </div>
    )
}
