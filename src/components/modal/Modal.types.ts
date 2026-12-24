import type { Child, VNode } from '@navse200/my-react'

export interface ModalProps {
    title: Child
    dismissOnBackdrop?: boolean
    busy?: boolean
    confirmation?: boolean
    className?: string
    children?: Child
}

export interface ModalState {
    content: VNode | null
}
