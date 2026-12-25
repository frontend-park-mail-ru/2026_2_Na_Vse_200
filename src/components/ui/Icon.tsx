import { createElement } from '@navse200/my-react'

const glyphs = {
    envelope: ['M3 5h18v14H3z', 'm3 6 9 7 9-7'],
    padlock: ['M5 10h14v11H5z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14v3'],
    arrowBack: ['M20 12H4m7-7-7 7 7 7'],
    chevronRight: ['m9 4 8 8-8 8'],
    arrowUp: ['M12 19V5m-6 6 6-6 6 6'],
    arrowDown: ['M12 5v14m-6-6 6 6 6-6'],
    chart: ['M3 3v18h18M8 16v-4m5 4V8m5 8V5'],
    heart: ['M20.8 8.8c0 4.4-8.8 10.2-8.8 10.2S3.2 13.2 3.2 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z'],
    play: ['m8 5 11 7-11 7V5Z'],
    check: ['m5 12 4 4L19 6'],
    close: ['m6 6 12 12M18 6 6 18'],
    edit: ['m14 6 4 4M4 20l5-1L20 8l-4-4L5 15l-1 5Z'],
    invite: ['M15 20H3v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2Z', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M19 8v6m-3-3h6'],
    stop: ['M6 6h12v12H6z'],
    exit: ['M10 4H5v16h5m5-12 4 4-4 4m4-4H9'],
    more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
    music: ['M9 18V5l12-2v13', 'M9 18a3 3 0 1 1-3-3c1.7 0 3 .9 3 2Z', 'M21 16a3 3 0 1 1-3-3c1.7 0 3 .9 3 2Z'],
    artist: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4 21a8 8 0 0 1 16 0'],
    grip: ['M9 5h.1 M15 5h.1 M9 12h.1 M15 12h.1 M9 19h.1 M15 19h.1'],
    queue: ['M4 5h16', 'M4 12h16', 'M4 19h16'],
    queueAdd: ['M3 5h17M3 11h10M3 17h7M18 14v8m-4-4h8'],
    playlistAdd: ['M3 5h10M3 11h8M3 17h5M18 5v12a3 3 0 1 1-3-3h3M18 5l4 2'],
    share: ['M12 16V3M7 8l5-5 5 5M4 13v8h16v-8'],
    trash: ['M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'],
}

export type IconName = keyof typeof glyphs

interface IconProps {
    name: IconName
    size?: number
    className?: string
    label?: string
}

export const Icon = ({ name, size = 20, className = '', label }: IconProps) => (
    <svg
        className={className}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden={label ? undefined : 'true'}
        aria-label={label}
        role={label ? 'img' : undefined}
        focusable="false"
    >
        <g>
            {glyphs[name].map((d, index) => (
                <path d={d} key={`${name}-${index}`} />
            ))}
        </g>
    </svg>
)
