type EmailAction = 'verify-email' | 'reset-password'

const actions: EmailAction[] = ['verify-email', 'reset-password']

// Store only the receiving tab ID. The one-time link stays in memory.
export function waitForEmail(action: EmailAction) {
    if (typeof BroadcastChannel === 'undefined') return
    try {
        const id = sessionStorage.getItem('email-tab')
        if (!id) return

        localStorage.setItem(action, id)
    } catch {
        // Private browsing may disable storage. The link still works directly.
    }
}

export function connectEmailTabs(navigate: (path: string) => void) {
    if (typeof BroadcastChannel === 'undefined') return () => {}
    const action = actions.find(item => location.pathname === '/' + item)
    let tab: string
    let receiver: string | null
    try {
        tab = crypto.randomUUID()
        sessionStorage.setItem('email-tab', tab)
        receiver = action && /^#[a-f0-9]{64}$/.test(location.hash) ? localStorage.getItem(action) : null
    } catch {
        return () => {}
    }

    const inbox = new BroadcastChannel('email-' + tab)
    inbox.onmessage = event => {
        const { path, reply } = event.data ?? {}
        if (typeof path !== 'string' || typeof reply !== 'string') return
        const target = actions.find(item => path.startsWith('/' + item + '#'))
        if (!target || !/^#[a-f0-9]{64}$/.test(path.slice(target.length + 1))) return
        if (localStorage.getItem(target) !== tab) return
        const allowed = target === 'reset-password' ? ['/login', '/forgot-password'] : ['/profile', '/signup']
        if (!allowed.includes(location.pathname)) return
        navigate(path)
        if (location.pathname + location.hash !== path) return
        window.focus()
        const ack = new BroadcastChannel('email-ack-' + reply)
        ack.postMessage('opened')
        ack.close()
    }

    let ack: BroadcastChannel | undefined
    if (receiver && receiver !== tab && history.length === 1) {
        const reply = crypto.randomUUID()
        const path = location.pathname + location.hash
        ack = new BroadcastChannel('email-ack-' + reply)
        ack.onmessage = event => {
            if (event.data === 'opened' && location.pathname + location.hash === path) window.close()
        }
        const target = new BroadcastChannel('email-' + receiver)
        target.postMessage({ path, reply })
        target.close()
        window.setTimeout(() => ack?.close(), 2000)
    }
    return () => {
        inbox.close()
        ack?.close()
    }
}
