import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const assets = fileURLToPath(new URL('../src/assets/', import.meta.url))
const generated = join(assets, 'generated')
const quality = 0.85

function findBrowser() {
    const explicit = process.env.WEBP_BROWSER_PATH
    if (explicit) {
        if (existsSync(explicit)) return resolve(explicit)
        throw new Error(`Браузер из WEBP_BROWSER_PATH не найден: ${explicit}`)
    }

    const windows = process.platform === 'win32'
    const names = windows
        ? ['chrome.exe', 'msedge.exe', 'chromium.exe']
        : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']
    const pathCandidates = (process.env.PATH ?? '')
        .split(delimiter)
        .filter(Boolean)
        .flatMap(dir => names.map(name => join(dir, name)))
    const installed = windows
        ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
              .filter((dir): dir is string => Boolean(dir))
              .flatMap(dir => [
                  join(dir, 'Google/Chrome/Application/chrome.exe'),
                  join(dir, 'Microsoft/Edge/Application/msedge.exe'),
              ])
        : [
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
              '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          ]

    const browser = [...installed, ...pathCandidates].find(existsSync)
    if (!browser)
        throw new Error('Для оптимизации изображений нужен Chrome, Edge или Chromium. Укажите WEBP_BROWSER_PATH.')
    return browser
}

function collectImages(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const path = join(directory, entry.name)
        if (path === generated) return []
        if (entry.isDirectory()) return collectImages(path)
        return entry.isFile() && /\.(png|jpe?g)$/i.test(entry.name) ? [path] : []
    })
}

function makeDocument(images: Buffer[], paths: string[]) {
    const markup = images.map((image, index) => {
        const mime = extname(paths[index]).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg'
        return `<img src="data:${mime};base64,${image.toString('base64')}">`
    })

    return `<!doctype html><html><body>${markup.join('\n')}
<script>
window.addEventListener('load', () => {
    const result = Array.from(document.images).map(image => {
        if (!image.naturalWidth || !image.naturalHeight) return null;
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d').drawImage(image, 0, 0);
        return canvas.toDataURL('image/webp', ${quality});
    });
    const output = document.createElement('pre');
    output.id = 'webp-result';
    output.textContent = JSON.stringify(result);
    document.body.replaceChildren(output);
});
</script></body></html>`
}

function convertImages(paths: string[], images: Buffer[]) {
    const browser = findBrowser()
    const temporary = mkdtempSync(join(tmpdir(), 'navse-webp-'))
    const html = join(temporary, 'convert.html')

    try {
        writeFileSync(html, makeDocument(images, paths))
        const result = spawnSync(
            browser,
            [
                '--headless',
                '--disable-gpu',
                '--disable-background-networking',
                '--no-first-run',
                '--no-default-browser-check',
                `--user-data-dir=${join(temporary, 'profile')}`,
                '--dump-dom',
                pathToFileURL(html).href,
            ],
            {
                encoding: 'utf8',
                windowsHide: true,
                timeout: 60000,
                maxBuffer: Math.max(
                    32 * 1024 * 1024,
                    images.reduce((sum, image) => sum + image.length * 4, 0),
                ),
            },
        )

        if (result.error || result.status !== 0) {
            throw new Error(`Не удалось запустить браузер для конвертации: ${result.error?.message ?? result.stderr}`)
        }
        const output = result.stdout.match(/<pre id="webp-result">(.*?)<\/pre>/s)?.[1]
        if (!output) throw new Error('Браузер не вернул результат конвертации изображений.')
        const urls: unknown = JSON.parse(output)
        if (!Array.isArray(urls) || urls.length !== paths.length) throw new Error('Неполный результат конвертации.')

        return urls.map((url: unknown, index: number) => {
            const prefix = 'data:image/webp;base64,'
            if (typeof url !== 'string' || !url.startsWith(prefix)) {
                throw new Error(`Не удалось преобразовать в WebP: ${relative(assets, paths[index])}`)
            }
            const image = Buffer.from(url.slice(prefix.length), 'base64')
            if (image.toString('ascii', 0, 4) !== 'RIFF' || image.toString('ascii', 8, 12) !== 'WEBP') {
                throw new Error(`Браузер вернул некорректный WebP: ${relative(assets, paths[index])}`)
            }
            return image
        })
    } finally {
        rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    }
}

const paths = collectImages(assets).sort()
const outputs = paths.map(path => join(generated, relative(assets, path).replace(/\.(png|jpe?g)$/i, '.webp')))
if (new Set(outputs).size !== outputs.length) throw new Error('У исходных изображений совпадают имена выходных WebP.')

if (paths.length) {
    const images = paths.map(path => readFileSync(path))
    const converted = convertImages(paths, images)
    converted.forEach((image, index) => {
        mkdirSync(dirname(outputs[index]), { recursive: true })
        writeFileSync(outputs[index], image)
        console.log(`${relative(assets, paths[index])}: ${images[index].length} → ${image.length} байт (WebP)`)
    })
}
