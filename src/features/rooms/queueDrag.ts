import type { RoomController } from './controller.ts'

export function moveQueueItem(ids: string[], from: number, to: number) {
    const order = [...ids]
    const [item] = order.splice(from, 1)
    order.splice(to, 0, item)
    return order
}

export function startQueueDrag(event: PointerEvent, controller: RoomController, from: number) {
    if (!event.isPrimary || event.button !== 0 || !controller.host) return
    const handle = event.currentTarget as HTMLButtonElement
    const list = handle.closest('ol')
    const { room, pending, disconnected } = controller.getState()
    if (!list || !room || pending || disconnected || room.queue.length < 2) return
    const rows = Array.from(list.children) as HTMLElement[]
    const source = rows[from]
    if (!source || rows.length !== room.queue.length) return

    const start = event.clientY
    const pointer = event.pointerId
    const lifetime = new AbortController()
    const options = { signal: lifetime.signal }
    let y = start
    let x = event.clientX
    let target = from
    let frame = 0
    let moving = false

    const valid = () => {
        const state = controller.getState()
        return (
            handle.isConnected &&
            !handle.disabled &&
            !state.pending &&
            !state.disconnected &&
            state.access === 'ready' &&
            state.room?.revision === room.revision
        )
    }

    const finish = (commit = false) => {
        if (lifetime.signal.aborted) return
        lifetime.abort()
        cancelAnimationFrame(frame)
        if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer)
        list.classList.remove('room-list--dragging')
        source.classList.remove('room-list__dragged')
        for (const row of rows) row.style.removeProperty('translate')
        if (commit && moving && target !== from && valid()) {
            void controller.reorder(
                moveQueueItem(
                    room.queue.map(item => item.id),
                    from,
                    target,
                ),
                room.revision,
            )
        }
    }

    const scroller = list.closest('.application__content') ?? document.scrollingElement
    const offset = y - source.getBoundingClientRect().top
    const preview = (scroll: boolean) => {
        const rect = list.getBoundingClientRect()
        const viewport = scroller?.getBoundingClientRect()
        const top = Math.max(0, viewport?.top ?? 0)
        const bottom = Math.min(window.innerHeight, viewport?.bottom ?? window.innerHeight)
        if (scroll && scroller && x >= rect.left && x <= rect.right) {
            if (y < top + 60) scroller.scrollTop -= 12
            else if (y > bottom - 60) scroller.scrollTop += 12
        }
        // offsetTop is independent of the temporary transforms used for the preview.
        const first = rows[0].offsetTop
        const gap = rows[1].offsetTop - first - rows[0].offsetHeight
        const distance = source.offsetHeight + gap
        const desired = Math.max(0, Math.min(rect.height - source.offsetHeight, y - offset - rect.top))
        const center = desired + source.offsetHeight / 2
        target = from
        for (const [index, row] of rows.entries()) {
            const middle = row.offsetTop - first + row.offsetHeight / 2
            if (index < from && center <= middle) target = Math.min(target, index)
            if (index > from && center >= middle) target = index
        }
        for (const [index, row] of rows.entries()) {
            if (index === from) row.style.translate = '0 ' + (desired - row.offsetTop + first) + 'px'
            else if (index >= target && index < from) row.style.translate = '0 ' + distance + 'px'
            else if (index <= target && index > from) row.style.translate = '0 ' + -distance + 'px'
            else row.style.removeProperty('translate')
        }
    }

    const draw = () => {
        if (!valid()) return finish()
        if (moving) preview(true)
        frame = requestAnimationFrame(draw)
    }

    handle.setPointerCapture(pointer)
    handle.addEventListener(
        'pointermove',
        move => {
            if (move.pointerId !== pointer) return
            x = move.clientX
            y = move.clientY
            if (!moving && Math.abs(y - start) >= 5) {
                moving = true
                list.classList.add('room-list--dragging')
                source.classList.add('room-list__dragged')
            }
        },
        options,
    )
    handle.addEventListener(
        'pointerup',
        up => {
            if (up.pointerId !== pointer) return
            if (!valid()) return finish()
            const bounds = list.getBoundingClientRect()
            if (
                up.clientX < bounds.left ||
                up.clientX > bounds.right ||
                up.clientY < bounds.top - 24 ||
                up.clientY > bounds.bottom + 24
            )
                return finish()
            y = up.clientY
            if (moving) preview(false)
            finish(true)
        },
        options,
    )
    const cancel = () => finish()
    handle.addEventListener('pointercancel', cancel, options)
    handle.addEventListener('lostpointercapture', cancel, options)
    window.addEventListener('blur', cancel, options)
    window.addEventListener(
        'keydown',
        key => {
            if (key.key === 'Escape') cancel()
        },
        options,
    )
    frame = requestAnimationFrame(draw)
}
