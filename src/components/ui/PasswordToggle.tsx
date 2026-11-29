import { createElement } from '@navse200/my-react'
import './PasswordToggle.scss'

interface Props {
    inputId: string
    visible: boolean
    disabled?: boolean
    onToggle: () => void
}

export function PasswordToggle({ inputId, visible, disabled, onToggle }: Props) {
    return (
        <button
            className="password-control__toggle"
            type="button"
            aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            aria-controls={inputId}
            disabled={disabled}
            onClick={onToggle}
        >
            <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
            >
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                <circle cx="12" cy="12" r="2.5" />
                {visible && <path d="m4 4 16 16" />}
            </svg>
        </button>
    )
}
