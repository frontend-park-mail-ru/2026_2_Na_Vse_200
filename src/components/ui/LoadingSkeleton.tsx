import { createElement } from '@navse200/my-react'
import './LoadingSkeleton.scss'

export function LoadingSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
    return (
        <div className="loading-skeleton" role="status" aria-label={label} aria-busy="true">
            {Array.from({ length: rows }, (_, index) => (
                <div key={index} className="loading-skeleton__row" aria-hidden="true">
                    <span />
                    <span />
                </div>
            ))}
        </div>
    )
}
