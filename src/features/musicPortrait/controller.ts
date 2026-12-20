import { createStore } from '../../shared/lib/store.ts'
import { errorMessage } from '../../shared/lib/forms.ts'
import type { CatalogStatus, EntityId } from '../../types/domain.ts'
import { getMusicPortrait } from './api.ts'
import type { MusicPortrait } from './types.ts'

interface PortraitState {
    status: CatalogStatus
    owner: EntityId | null
    data: MusicPortrait | null
    error: string
}

export function createMusicPortrait() {
    const initial: PortraitState = { status: 'idle', owner: null, data: null, error: '' }
    const store = createStore(initial)
    let request: AbortController | undefined

    const reset = () => {
        request?.abort()
        request = undefined
        store.setState(initial)
    }

    const load = async (owner: EntityId, force = false) => {
        const state = store.getState()
        if (!force && state.owner === owner && state.status !== 'idle') return
        request?.abort()
        const controller = new AbortController()
        request = controller
        store.setState({ owner, status: 'loading', data: null, error: '' })
        try {
            const data = await getMusicPortrait(AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]))
            if (!controller.signal.aborted) store.setState({ status: 'ready', data })
        } catch (error) {
            if (!controller.signal.aborted) store.setState({ status: 'error', error: errorMessage(error) })
        }
    }

    return { ...store, load, reset }
}
