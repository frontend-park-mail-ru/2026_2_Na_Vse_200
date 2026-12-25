import { createElement, useState } from '@navse200/my-react'
import { Icon } from '../ui/Icon.tsx'
import { Modal } from './Modal.tsx'
import './CopyLinkDialog.scss'

interface Props {
    title: string
    link: string
    label?: string
    description?: string
    copiedButtonLabel?: string
    qrPath?: string
}

export function CopyLinkDialog({ title, link, label = 'Ссылка', description, copiedButtonLabel, qrPath }: Props) {
    const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')

    const copy = async (event: MouseEvent) => {
        const input = (event.currentTarget as HTMLButtonElement)
            .closest('dialog')
            ?.querySelector<HTMLInputElement>('input')
        try {
            await navigator.clipboard.writeText(link)
            setStatus('copied')
        } catch {
            setStatus('manual')
            input?.focus()
            input?.select()
        }
    }

    return (
        <Modal title={title} className="copy-link-dialog">
            <div className="copy-link-dialog__body">
                {qrPath && (
                    <svg
                        className="copy-link-dialog__qr"
                        viewBox="0 0 49 49"
                        role="img"
                        aria-label="QR-код для входа в комнату"
                    >
                        <path d={qrPath} fill="#000" />
                    </svg>
                )}
                {description && <p>{description}</p>}
                <label className="copy-link-dialog__field">
                    {label}
                    <input type="text" readOnly value={link} />
                </label>
                <button className="catalog-button copy-link-dialog__button" type="button" onClick={copy}>
                    {status === 'copied' && <Icon name="check" size={18} />}
                    {status === 'copied' && copiedButtonLabel ? copiedButtonLabel : 'Копировать ссылку'}
                </button>
                <span className="copy-link-dialog__status" role="status">
                    {status === 'copied' ? 'Ссылка скопирована.' : ''}
                </span>
                {status === 'manual' && <p role="status">Скопируйте выделенную ссылку вручную.</p>}
            </div>
        </Modal>
    )
}
