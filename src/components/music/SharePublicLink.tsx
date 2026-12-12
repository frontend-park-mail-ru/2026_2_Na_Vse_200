import { createElement, useState } from '@navse200/my-react'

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
        <div>
            <button type="button" className="catalog-button" onClick={share}>
                Поделиться
            </button>
            {status === 'copied' && <p role="status">Ссылка скопирована</p>}
            {status === 'manual' && (
                <p role="status">
                    Скопируйте ссылку вручную: <span>{url}</span>
                </p>
            )}
        </div>
    )
}
