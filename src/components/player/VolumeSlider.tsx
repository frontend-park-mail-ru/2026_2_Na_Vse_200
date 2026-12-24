import { createElement } from '@navse200/my-react'
import './VolumeSlider.scss'

interface Props {
    volume: number
    onChange: (volume: number) => void
    disabled?: boolean
    className?: string
}

export function VolumeSlider({ volume, onChange, disabled, className = '' }: Props) {
    const percent = Math.round(volume * 10000) / 100
    return (
        <input
            className={`volume-slider ${className}`}
            type="range"
            min="0"
            max="100"
            step="0.01"
            value={percent}
            aria-label="Громкость"
            disabled={disabled}
            onInput={event => onChange(Number((event.currentTarget as HTMLInputElement).value) / 100)}
            style={{
                backgroundImage: `linear-gradient(to right, var(--color-accent-strong) ${percent}%, var(--color-white) ${percent}%)`,
            }}
        />
    )
}
