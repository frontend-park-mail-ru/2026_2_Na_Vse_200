// Room URLs fit QR version 6-L: two 68-byte blocks with 18 parity bytes each.
// Encode locally so the invite fragment never reaches an external image service.
function multiply(a: number, b: number) {
    let product = 0
    while (b) {
        if (b & 1) product ^= a
        a = (a << 1) ^ (a & 128 ? 0x11d : 0)
        b >>= 1
    }
    return product
}

function parity(data: number[]) {
    let generator = [1]
    let root = 1
    for (let i = 0; i < 18; i++) {
        const next = [...generator, 0]
        generator.forEach((v, j) => {
            next[j + 1] ^= multiply(v, root)
        })
        generator = next
        root = multiply(root, 2)
    }
    const result = Array<number>(18).fill(0)
    for (const byte of data) {
        const factor = byte ^ result[0]
        result.shift()
        result.push(0)
        for (let i = 0; i < 18; i++) result[i] ^= multiply(factor, generator[i + 1])
    }
    return result
}

function encode(url: string) {
    const input = new TextEncoder().encode(url)
    if (input.length > 134) return
    const bits: number[] = []
    const append = (value: number, length: number) => {
        for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
    }
    append(4, 4)
    append(input.length, 8)
    for (const byte of input) append(byte, 8)
    append(0, 4)
    for (let i = 0; bits.length < 136 * 8; i++) append(i % 2 ? 0x11 : 0xec, 8)
    const bytes = Array.from({ length: 136 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => n * 2 + b, 0))
    const left = bytes.slice(0, 68)
    const right = bytes.slice(68)
    bits.length = 0
    for (const [a, b] of [
        [left, right],
        [parity(left), parity(right)],
    ]) {
        a.forEach((value, i) => {
            append(value, 8)
            append(b[i], 8)
        })
    }
    return bits
}

export function inviteQr(link: string) {
    const bits = encode(link)
    if (!bits) return
    const size = 41
    const cells = Array.from({ length: size }, () => Array<number>(size).fill(-1))
    for (let i = 0; i < size; i++) cells[6][i] = cells[i][6] = 1 - (i % 2)
    function square(cx: number, cy: number, radius: number, white: number[]) {
        for (let y = -radius; y <= radius; y++)
            for (let x = -radius; x <= radius; x++) {
                const row = cells[cy + y]
                if (row && row[cx + x] !== undefined)
                    row[cx + x] = Number(!white.includes(Math.max(Math.abs(x), Math.abs(y))))
            }
    }
    square(3, 3, 4, [2, 4])
    square(37, 3, 4, [2, 4])
    square(3, 37, 4, [2, 4])
    square(34, 34, 2, [1])

    // Format bits for level L, mask 0, repeated on both axes.
    const format = 0x77c4
    for (let i = 0; i < 15; i++) {
        const bit = (format >> i) & 1
        cells[i < 6 ? i : i < 8 ? i + 1 : 8][i < 8 ? 8 : i === 8 ? 7 : 14 - i] = bit
        if (i < 8) cells[8][size - 1 - i] = bit
        else cells[size - 15 + i][8] = bit
    }
    cells[size - 8][8] = 1
    let index = 0
    let up = true
    for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--
        for (let row = 0; row < size; row++) {
            const y = up ? size - 1 - row : row
            for (const x of [col, col - 1]) {
                if (cells[y][x] !== -1) continue
                cells[y][x] = (bits[index++] ?? 0) ^ Number((x + y) % 2 === 0)
            }
        }
        up = !up
    }
    let path = ''
    cells.forEach((row, y) =>
        row.forEach((dark, x) => {
            if (dark) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'
        }),
    )
    return path
}
