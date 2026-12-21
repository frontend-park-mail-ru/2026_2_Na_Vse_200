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
}

export function CopyLinkDialog({ title, link, label = 'Ссылка', description, copiedButtonLabel }: Props) {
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
