// Opens the real UI on test data and tries it in a browser, without a build, a login or a
// database: `bun run ui /review "click=I know this" shot`. See docs/development.md.
import '@/test/preload' // must stay first: selects the in-memory database
import { mkdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { FAKE_AI } from './fake-ai'
import { isolation } from './isolation'
import { answerVoice, LOCAL_VOICE, localVoiceFiles } from './voice-files'
import { voiceLog } from './voices'
import { fakeMicrophone } from './fake-microphone'
import { fakeRecognition } from './fake-recognition'
import { build, createServer, type InlineConfig } from 'vite'

const HELP = `Usage: bun run ui [route] [actions...] [--width 375] [--height 720] [--serve] [--test-library]
                          [--large-library] [--empty] [--dictionary] [--slow] [--build] [--reduced-motion] [--ai]
                          [--mic 1,2-3,silence,refused] [--hear 会长,silence,refused] [--voice]

  click=Text      click the first visible control with this exact text or label
  click=Text#2    the second one, and so on; those in the open dialog or popup come first
  try=text        click the first control whose text or label contains this, in any case; if there is
                  none, list the controls and go on, which suits a long run with uncertain labels
  field=Text      replace what is in the first text field of the screen or open dialog
  drag=A>B        drag the control A to B with a finger; B can also be an image or a position: 180,300
  type=Text       type into the focused field
  file=path       choose this file in the file input of the screen
  press=Enter     press a key and wait for the result
  keys            list the keys that work now, each with its button
  keys=Space,2,p  press these keys one after the other, as hotkeys
  wait=Text       wait until the screen shows this text, also as part of a longer one;
                  words in color have a line per Hanzi, so wait for a single one
  waitlong=Text   the same for up to 90 seconds instead of five, such as for sounds of --voice
  sleep=3         wait three seconds, for what the screen does not show, such as a sound
  text            print the texts and [controls] of the screen, or of the open dialog or
                  popup, with the size of controls below 44 pixels and how much is cut off
  icons           print where the icons of buttons and fold-out lines are: the horizontal center,
                  and how far each is off the vertical center of its control
  edges           print the vertical lines on the screen: where texts start, and the left and right
                  edges of boxes, each with what is on it; few lines with much on them look tidy
  eval=code       print the result of a JavaScript expression
  profile=code    like eval, and print in which functions the time went; best with --build --slow
  answer=5        answer five review cards with Good; answer=all goes on to the end of the session
  shot            save a screenshot (also done at the end)
  goto=library    change the route (without a slash, which Git Bash would turn into a path)
  offline         lose the connection: all requests fail, until the action online or a reload
  restart         open the first route again with empty browser storage, to try another case
                  without compiling again; what the server saved stays

--serve keeps the app open for your own browser, already signed in.
--test-library uses its 150 words instead of four; they have HSK levels only with --dictionary.
--large-library adds the full dictionary with its 4,000 most frequent words marked as known.
--empty starts with an empty library.
--dictionary also loads the full dictionary from dist/seeds (four seconds more).
--slow behaves like a phone on a mobile network.
--reduced-motion behaves like a device with that setting.
--ai sets a key and fakes the answers of AI, which cost nothing; "eval=calls" shows what was asked.
--mic fakes the microphone: each recording gets the next of these tones in a synthetic voice.
--hear fakes speech recognition: each time, it understands the next of these texts.
--voice takes the files of the natural voice from this computer (177 MB, loaded the first time).
--build uses the optimized code, for measuring speed: development code is slower.`

/** Bun can only press named keys, and not all of them reach the page. */
const pressInPage = (key: string) =>
  `void document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
    key: ${JSON.stringify(key === 'Space' ? ' ' : key)}, bubbles: true, cancelable: true }))`

const LIST_KEYS = `import('/src/lib/shortcuts.ts').then(({ reachableKeys }) =>
  [...reachableKeys()].map(([key, element]) => key + ': ' +
    (element.ariaLabel || element.textContent.trim())).join('\\n'))`

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    width: { type: 'string', default: '375' },
    height: { type: 'string', default: '720' },
    serve: { type: 'boolean', default: false },
    'test-library': { type: 'boolean', default: false },
    'large-library': { type: 'boolean', default: false },
    empty: { type: 'boolean', default: false },
    dictionary: { type: 'boolean', default: false },
    slow: { type: 'boolean', default: false },
    build: { type: 'boolean', default: false },
    ai: { type: 'boolean', default: false },
    mic: { type: 'string' },
    hear: { type: 'string' },
    voice: { type: 'boolean', default: false },
    'reduced-motion': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
})
if (values.help) {
  console.log(HELP)
  process.exit()
}
// Git Bash turns a leading / into the path of its own folder.
const toRoute = (text: string) =>
  `/${text.replace(/^[A-Z]:\/.*\//i, '').replace(/^\//, '')}`
const isAction = (text: string) =>
  ['shot', 'text', 'icons', 'edges', 'restart', 'offline', 'online'].includes(
    text,
  ) || /^[a-z]+=/.test(text)
const route = toRoute(
  positionals[0] && !isAction(positionals[0]) ? positionals.shift()! : 'review',
)

/** Only requests of the app itself fail: Vite would reload the page after a real loss. */
const connectionScript = (isOnline: boolean) => `(
  window.realFetch ??= window.fetch,
  window.fetch = ${isOnline ? 'window.realFetch' : "() => Promise.reject(new TypeError('Load failed'))"},
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => ${isOnline} }),
  dispatchEvent(new Event('${isOnline ? 'online' : 'offline'}')),
  undefined
)`

const OUTPUT = join('node_modules', '.cache', 'ui')
const TIMEOUT_MS = 5000
const LONG_TIMEOUT_MS = 90_000
const start = performance.now()
// Everything starts at the same time; requests wait until the app is ready.
const app = startApp()
/** With --build, the real server answers for the UI too, with its headers and its security policy. */
let builtUi: Promise<{ handle: (request: Request) => Promise<Response> }>
const isForUi = ({ url }: Request) =>
  !!values.build && !new URL(url).pathname.startsWith('/api')
const api = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  fetch: async (request) =>
    isForUi(request)
      ? ((await answerVoice(request)) ?? (await builtUi)!.handle(request))
      : (await app)(request),
})
const web = startWeb()

if (values.serve) {
  console.log(
    `${(await web).origin}/#${route} (test data in memory; Ctrl+C to stop)`,
  )
} else {
  const isOk = await tryInBrowser().catch((error: unknown) => {
    console.error(`FAIL  ${error instanceof Error ? error.message : error}`)
    return false
  })
  Bun.WebView.closeAll()
  const { server } = await web
  await Promise.all([server.close(), api.stop(true)])
  console.log(`${secondsSince(start)}s`)
  process.exit(isOk ? 0 : 1)
}

function secondsSince(begin: number) {
  return ((performance.now() - begin) / 1000).toFixed(1)
}

/** Sets the file that the user would choose in the dialog of the system. */
function fileScript(name: string, base64: string) {
  return `(() => {
  const input = document.querySelector('input[type=file]')
  if (!input) return false
  const files = new DataTransfer()
  const bytes = Uint8Array.from(atob('${base64}'), (c) => c.charCodeAt(0))
  files.items.add(new File([bytes], ${JSON.stringify(name)}))
  input.files = files.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
  return true
})()`
}

async function startApp() {
  process.env.DEBUG_TOOLS = '1'
  process.env.BETTER_AUTH_SECRET = crypto.randomUUID() // avoids a warning
  const { app, createUser, phraseInput } = await import('@/test/api')
  const { advanceSchedules } = await import('@/server/admin/management')
  const user = await createUser()
  if (values.dictionary || values['large-library']) {
    const { createAllPhrases } = await import('@/seeding/phrases')
    const { createAllCharacters } = await import('@/seeding/characters')
    await Promise.all([createAllPhrases(), createAllCharacters()])
  }
  const { CharactersService } =
    await import('@/server/api/dictionary/characters/characters.service')
  // for the card that opens on tapping a character
  await CharactersService.addCharacters([
    { char: '学', trad: '學', pinyin: 'xue2', definitions: ['to study'] },
    { char: '行', trad: '行', pinyin: 'hang2', definitions: ['row; line'] },
    { char: '行', trad: '行', pinyin: 'xing2', definitions: ['to walk'] },
    { char: '很', trad: '很', pinyin: 'hen3', definitions: ['very'], rank: 9 },
    { char: '银', trad: '銀', pinyin: 'yin2', definitions: ['silver'] },
  ])
  if (!values.dictionary)
    await CharactersService.addCharacterComponents(
      ['银', '很', '跟', '眼'].map((char) => ({
        char,
        decomposition: char === '银' ? ['钅', '艮'] : ['艮'],
      })),
    )
  // Adds the session itself, so nobody has to sign in.
  const handle = (request: Request) => {
    request.headers.set('cookie', user.cookie)
    return app.handle(request)
  }

  if (values['large-library']) {
    const { addLargeLibrary } = await import('@/test/large-library')
    await addLargeLibrary(user)
    return handle
  }

  if (values['test-library']) {
    const { addTestWords, restoreTestLibrary } =
      await import('@/seeding/test-library')
    process.env.TEST_USERNAME = user.name
    await addTestWords()
    await restoreTestLibrary(user.id)
    return handle
  }

  const { PhrasesService } =
    await import('@/server/api/dictionary/phrases/phrases.service')
  const phrases = await PhrasesService.addPhrases([
    phraseInput('猫', 'mao1', 'cat'),
    // too long for one line, as many real ones are
    phraseInput(
      '学习',
      'xue2 xi2',
      'to study; to learn; to acquire knowledge or a skill; to follow the example of somebody',
    ),
    // one with a measure word, one without
    {
      ...phraseInput('图书馆', 'tu2 shu1 guan3', 'library'),
      measureWord: '座',
      hsk: 1,
    },
    // with an example, which new words are also asked with
    {
      ...phraseInput('漂亮', 'piao4 liang5', 'pretty; beautiful'),
      hsk: 1,
      example: {
        charText: '你的猫很漂亮。',
        pinyinText: 'ni3 de5 mao1 hen3 piao4 liang5 .',
        translation: 'Your cat is pretty.',
      },
    },
    phraseInput('苹果', 'ping2 guo3', 'apple'), // not in the library
    phraseInput('银行', 'yin2 hang2', 'bank'), // marked as known
    phraseInput('行人', 'xing2 ren2', 'pedestrian'), // new, with another reading of 行
  ])
  if (values.empty) return handle
  const idOf = (text: string) =>
    phrases.find(({ key }) => key.startsWith(`${text}-`))!.id
  const addCard = (phraseId: number) =>
    user.request<{ id: number }>('POST', '/flashcards', { phraseId })
  // Two words reviewed before and due again, then two new ones.
  for (const { id } of phrases.slice(0, 2)) {
    const card = (await addCard(id)).body
    await user.request('POST', `/flashcards/${card.id}/reviews`, {
      ratings: ['hanzi_to_meaning', 'hanzi_to_pinyin'].map((direction) => ({
        direction,
        rating: 'good',
        reps: 0,
      })),
    })
  }
  advanceSchedules(user.id, 7)
  await user.request('PUT', '/reader/known', {
    phraseIds: [idOf('银行')],
    isKnown: true,
  })
  for (const { id } of phrases.slice(2, 4)) await addCard(id)
  await addCard(idOf('行人'))
  // in the library, new, marked as known, with an open reading, and not in the dictionary
  await user.request('POST', '/word-lists', {
    name: 'Textbook',
    words: [
      { charText: '猫', pinyinText: 'mao1', section: 'Lesson 1' },
      { charText: '苹果', pinyinText: 'ping2guo3', section: 'Lesson 1' },
      { charText: '银行', pinyinText: 'yin2hang2', section: 'Lesson 2' },
      { charText: '学不存在', section: 'Lesson 2' },
      { charText: '打篮球', section: 'Lesson 2' },
    ],
  })

  return handle
}

async function startWeb() {
  const free = Bun.serve({ port: 0, fetch: () => new Response() })
  const { port } = free
  await free.stop(true)
  const shared: InlineConfig = {
    configFile: false, // without the certificate and the service worker
    cacheDir: 'node_modules/.vite-ui',
    logLevel: 'error',
    plugins: [isolation, voiceLog, localVoiceFiles, tailwindcss(), svelte()],
    resolve: { tsconfigPaths: true },
    assetsInclude: ['**/*.ogg'],
  }
  const proxy = { '/api': `http://127.0.0.1:${api.port}` }
  const origin = `http://localhost:${port}`
  if (values.build) {
    const outDir = join(OUTPUT, 'build')
    await build({
      ...shared,
      mode: 'production',
      build: {
        outDir,
        emptyOutDir: true,
        // so that a profile has the names of functions
        minify: !positionals.some((action) => action.startsWith('profile=')),
      },
    })
    builtUi = app.then(async () => {
      const { createApp } = await import('@/server/app')
      const ui = createApp({ staticAssets: outDir })
      await ui.modules
      return ui
    })
    await builtUi
    return {
      server: { close: async () => {} },
      origin: `http://localhost:${api.port}`,
    }
  }
  const server = await createServer({
    ...shared,
    server: {
      port,
      strictPort: true,
      proxy,
      hmr: values.serve,
      watch: values.serve ? {} : null,
      // compiled while the browser starts
      warmup: { clientFiles: ['src/main.ts', 'src/**/*.svelte'] },
    },
  })
  await server.listen()
  return { server, origin }
}

async function tryInBrowser() {
  const problems: string[] = []
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  await using view = new Bun.WebView({
    width: Number(values.width),
    height: Number(values.height),
    backend: {
      type: 'chrome',
      url: false, // never a browser that is already open
      // some terminals on Windows set __COMPAT_LAYER, and Edge then starts again out of reach
      argv: ['--edge-skip-compat-layer-relaunch'],
      ...((await Bun.file(edge).exists()) && { path: edge }),
    },
    console: (type, ...args) => {
      const text = args.map(String).join(' ')
      // Skeleton causes this one in development only.
      if (text.includes('flush_sync_ignored')) return
      if (type === 'error' || type.startsWith('warn')) {
        problems.push(`console: ${text}`)
      }
    },
  })
  const find = (text: string, isControl: boolean, isPart = false) => {
    const [, name, index = '1'] = text.match(/^(.*?)(?:#(\d+))?$/)!
    return view.evaluate<{ x: number; y: number } | null>(`(() => {
      const controls = 'button, a, label, input, select, summary, [role=button], [role^=menuitem], [role=img]'
      const open = [...document.querySelectorAll('[data-part=content][data-state=open]')]
        .filter((e) => e.matches('[role=dialog], [role=alertdialog], [role=menu]')).at(-1)
      const page = [...document.querySelectorAll(${isControl} ? controls : 'body *')]
      const all = [...page.filter((e) => open?.contains(e)), ...page.filter((e) => !open?.contains(e))]
      const found = all.filter((e) => {
        const box = e.getBoundingClientRect()
        const names = [e.innerText?.trim(),
          e.innerText?.trim().replace(/\\s+/g, ' '), // as the action text prints it
          e.ariaLabel, e.title, e.placeholder,
          ...(e.innerText ?? '').split('\\n').map((line) => line.trim())]
        return box.width > 0 && box.height > 0 && (${isControl}
          ? ${isPart}
            ? names.some((n) => n?.toLowerCase().includes(${JSON.stringify(name!.toLowerCase())}))
            : names.includes(${JSON.stringify(name)})
          : e.innerText?.includes(${JSON.stringify(name)}))
      })[${Number(index) - 1}]
      // a tap on a disabled control does nothing, for example while the screen still loads
      if (!found || (${isControl} && found.disabled)) return null
      found.scrollIntoView({ block: 'nearest' })
      const box = found.getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    })()`)
  }
  /** Returns how many review cards were answered. A first look is not an answer. */
  const answerCards = (count: number) =>
    view.evaluate<number>(`(async () => {
      const isOver = () => document.querySelector('[aria-label="End of the session"]')
      const nameOf = (e) => (e.ariaLabel || e.textContent).trim()
      let answered = 0
      for (let step = 0; answered < ${count} && !isOver(); step++) {
        if (step > 400) throw new Error('The session does not end.')
        const buttons = [...document.querySelectorAll('button:enabled')]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }))
        const next = buttons.find((e) => ['Show answer', 'I know this'].includes(nameOf(e)))
        const good = buttons.filter((e) => /Good$/.test(nameOf(e)))
        if (next) next.click()
        else if (good.length) {
          good.forEach((e) => e.click())
          answered++
        }
        await new Promise((r) => setTimeout(r, 310)) // a double tap is ignored for 300 ms
      }
      return answered
    })()`)
  /** Only what is in view, of the main part or an open dialog. */
  const readEdges = () =>
    view.evaluate<string>(`(() => {
      const root = [...document.querySelectorAll('[role=dialog][data-state=open]')].at(-1)
        ?? document.querySelector('main')
      const texts = {}, boxes = {}
      const add = (lines, box, name) => {
        if (box.width < 2 || !box.height || box.bottom < 0 || box.top > innerHeight) return
        const line = lines === texts
          ? box.left.toFixed(0)
          : box.left.toFixed(0) + ' to ' + box.right.toFixed(0)
        ;(lines[line] ??= new Set()).add(name.trim().replace(/\\s+/g, ' ').slice(0, 20))
      }
      for (const e of root.querySelectorAll('*')) {
        const style = getComputedStyle(e)
        const isBox = style.backgroundColor !== 'rgba(0, 0, 0, 0)'
          || parseFloat(style.borderTopWidth) > 0 || style.boxShadow.includes('inset')
        if (isBox) add(boxes, e.getBoundingClientRect(), e.ariaLabel || e.innerText || e.tagName)
        // texts inside a line start wherever the text before them ends
        const first = [...e.childNodes].find((n) => n.nodeType !== 8 && n.textContent.trim())
        if (first?.nodeType !== 3 || style.display === 'inline') continue
        const range = document.createRange()
        range.selectNodeContents(first)
        add(texts, range.getBoundingClientRect(), first.data)
      }
      const print = (title, lines) => [title, ...Object.entries(lines)
        .sort((a, b) => b[1].size - a[1].size)
        .map(([line, names]) => '  ' + line + ': ' + names.size + '  '
          + [...names].slice(0, 4).join(' | '))]
      return [...print('Texts start at', texts), ...print('Boxes', boxes)].join('\\n')
    })()`)
  const waitFor = async (
    text: string,
    isControl: boolean,
    timeout = TIMEOUT_MS,
  ) => {
    const end = Date.now() + timeout
    while (Date.now() < end) {
      const position = await find(text, isControl)
      if (position) return position
      await Bun.sleep(30)
    }
    const visible = await view.evaluate<string>(`
      [document.body.innerText, ...[...document.querySelectorAll('button, input')]
        .filter((e) => e.checkVisibility())
        .map((e) => e.ariaLabel || e.title || e.placeholder)]
        .join(' | ').replace(/\\s+/g, ' ')`)
    throw new Error(
      `"${text}" did not appear${isControl ? ' as the whole label of a control that is enabled' : ''}. On the screen: ${visible.slice(0, 600)}`,
    )
  }
  const tryClick = async (text: string) => {
    let position = await find(text, true, true)
    // the screen may still be loading
    for (const end = Date.now() + 2000; !position && Date.now() < end;) {
      await Bun.sleep(50)
      position = await find(text, true, true)
    }
    if (position) {
      await view.click(position.x, position.y)
      return await settle()
    }
    const labels = await view.evaluate<string>(`
      [...document.querySelectorAll('button, a, [role^=menuitem]')]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.disabled)
        .map((e) => (e.ariaLabel || e.innerText).trim().replace(/\\s+/g, ' ').slice(0, 30))
        .join(' | ')`)
    console.log(`MISS  "${text}", only: ${labels.slice(0, 500)}`)
    problems.push(`no control contains "${text}"`)
  }
  const fillField = async (text: string) => {
    const isFound = await view.evaluate<boolean>(`(() => {
      const open = [...document.querySelectorAll('[role=dialog][data-state=open]')].at(-1)
      const field = [...(open ?? document.querySelector('main'))
        .querySelectorAll('textarea, input:not([type=radio], [type=checkbox], [type=file], [type=range])')]
        .find((e) => e.checkVisibility())
      field?.focus()
      field?.select()
      return !!field
    })()`)
    if (!isFound) throw new Error('There is no text field on the screen.')
    await view.type(text)
  }
  /**
   * Until requests and rendering are done, as far as can be seen from outside, and longer
   * than the app ignores the second tap of a double tap. A screen that never rests, such as while a
   * text is read aloud, is not waited for.
   */
  const settle = async () => {
    let before = ''
    const end = performance.now() + 5000
    for (
      let same = 0;
      same < 6 && performance.now() < end;
      await Bun.sleep(50)
    ) {
      const now = await view.evaluate<string>('document.body.innerHTML')
      same = now === before ? same + 1 : 0
      before = now
    }
  }
  const drag = async (from: string, to: string) => {
    const start = await waitFor(from, true)
    const [x, y] = to.split(',').map(Number)
    const end = x && y ? { x, y } : await waitFor(to, true)
    const touch = (type: string, touchPoints: { x: number; y: number }[]) =>
      view.cdp('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [start])
    for (let step = 1; step <= 5; step++) {
      const at = (a: number, b: number) => a + ((b - a) * step) / 5
      await touch('touchMove', [
        { x: at(start.x, end.x), y: at(start.y, end.y) },
      ])
      await Bun.sleep(20)
    }
    await touch('touchEnd', [])
    await settle()
  }
  let shots = 0
  const shoot = async () => {
    await settle()
    const path = join(OUTPUT, `${++shots}.png`)
    await Bun.write(path, await view.screenshot())
    console.log(`shot  ${path}`)
    const outside = await view.evaluate<string[]>(`
      [...document.querySelectorAll('button, input, select')]
        .filter((e) => {
          const { left, right, width } = e.getBoundingClientRect()
          // what can be scrolled into view, such as a row of chips, is fine
          const row = e.closest('.overflow-x-auto')
          if (row && row.getBoundingClientRect().right <= innerWidth) return false
          return width > 1 && (left < 0 || right > innerWidth)
        })
        .map((e) => e.ariaLabel || e.innerText || e.placeholder || e.className)`)
    for (const name of outside) problems.push(`outside the screen: ${name}`)
    // what is above or below the screen in a popup cannot be scrolled to
    const cutOff = await view.evaluate<string[]>(`
      [...document.querySelectorAll('[data-part=content][data-state=open]')]
        .filter((e) => {
          const { top, bottom, height } = e.getBoundingClientRect()
          return height > 1 && (top < -1 || bottom > innerHeight + 1)
        })
        .map((e) => e.innerText.trim().slice(0, 40))`)
    for (const text of cutOff)
      problems.push(`popup outside the screen: ${text}`)
    // the newest popup is the last one in the page
    const covered = await view.evaluate<string | null>(`(() => {
      const open = [...document.querySelectorAll('[data-part=content][data-state=open]')]
        .filter((e) => e.matches('[role=dialog], [role=alertdialog], [role=menu]')).at(-1)
      if (!open) return null
      const { x, y, width, height } = open.getBoundingClientRect()
      const top = document.elementFromPoint(x + width / 2, y + height / 2)
      return !top || open.contains(top) ? null : open.innerText.slice(0, 60)
    })()`)
    if (covered) problems.push(`popup behind something else: ${covered}`)
  }
  /** The controls and texts of the page, or of the dialog or popup that is open. */
  const readScreen = () =>
    view.evaluate<string>(`(() => {
      const controls = 'button, a, label, input, select, textarea, summary, [role=button], [role^=menuitem]'
      const lines = []
      const read = (node) => {
        if (node.nodeType === 3) {
          const text = node.textContent.trim().replace(/\\s+/g, ' ')
          if (text) lines.push(text)
          return
        }
        if (node.nodeType !== 1) return
        // a box that is only there for its contents does not count as visible
        if (getComputedStyle(node).display !== 'contents' && !node.checkVisibility({ visibilityProperty: true })) return
        if (!node.matches(controls)) return node.childNodes.forEach(read)
        const { width, height } = node.getBoundingClientRect()
        const name = node.ariaLabel || node.innerText?.trim().replace(/\\s+/g, ' ') || node.title ||
          node.placeholder || node.type || '?'
        const isSmall = width < 44 || height < 44
        const state = (node.disabled ? ' disabled' : '') +
          (node.ariaPressed === 'true' || node.checked ? ' on' : '')
        if (width > 1) lines.push('[' + name + ']' + state +
          (isSmall ? ' ' + Math.round(width) + 'x' + Math.round(height) : ''))
        if (node.matches('label')) node.querySelectorAll('input, select').forEach(read)
      }
      const open = [...document.querySelectorAll('[data-part=content][data-state=open]')]
        .filter((e) => e.matches('[role=dialog], [role=alertdialog], [role=menu]'))
      read(open.at(-1) ?? document.body)
      for (const e of document.querySelectorAll('main, main *')) {
        const { overflowY } = getComputedStyle(e)
        if (e.scrollHeight > e.clientHeight + 1 && ['auto', 'scroll'].includes(overflowY))
          lines.push('(scrolls: ' + e.scrollHeight + ' of ' + e.clientHeight + ' px)')
      }
      return lines.join('\\n')
    })()`)
  const readIcons = () =>
    view.evaluate<string>(`[...document.querySelectorAll('button svg, summary svg')]
      .filter((e) => e.checkVisibility())
      .map((e) => {
        const control = e.closest('button, summary')
        const [icon, box] = [e, control].map((x) => x.getBoundingClientRect())
        const offset = icon.y + icon.height / 2 - box.y - box.height / 2
        const name = control.ariaLabel || control.innerText.trim().replace(/\\s+/g, ' ')
        return 'x ' + Math.round(icon.x + icon.width / 2) + '  off ' + Math.round(offset) +
          '  ' + name.slice(0, 50)
      }).join('\\n')`)
  const chooseFile = async (path: string) => {
    const base64 = readFileSync(path).toString('base64')
    const end = Date.now() + TIMEOUT_MS
    // the screen may still be loading
    while (!(await view.evaluate(fileScript(basename(path), base64)))) {
      if (Date.now() > end)
        throw new Error('There is no file input on the screen')
      await Bun.sleep(30)
    }
    await settle()
  }
  const goto = async (path: string) => {
    await view.evaluate(`void (location.hash = ${JSON.stringify(path)})`)
    await settle()
  }

  mkdirSync(OUTPUT, { recursive: true })
  await view.navigate('about:blank')
  // Browser windows cannot be as narrow as a phone; this can.
  await view.cdp('Emulation.setDeviceMetricsOverride', {
    width: Number(values.width),
    height: Number(values.height),
    deviceScaleFactor: 1,
    mobile: true,
  })
  // The app must be dark even on a device that prefers light.
  await view.cdp('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: 'light' },
      ...(values['reduced-motion']
        ? [{ name: 'prefers-reduced-motion', value: 'reduce' }]
        : []),
    ],
  })
  view.addEventListener('Runtime.exceptionThrown', (event) => {
    const { exceptionDetails: details } = (event as MessageEvent).data
    problems.push(`error: ${details.exception?.description ?? details.text}`)
  })
  await view.cdp('Runtime.enable')
  const fakes = [
    ...(values.ai ? [FAKE_AI] : []),
    ...(values.voice ? [LOCAL_VOICE] : []),
    ...(values.mic ? [fakeMicrophone(values.mic)] : []),
    ...(values.hear ? [fakeRecognition(values.hear)] : []),
  ]
  if (fakes.length) await view.cdp('Page.enable')
  for (const source of fakes)
    await view.cdp('Page.addScriptToEvaluateOnNewDocument', { source })
  const { origin } = await web
  await app
  const open = async () => {
    await view.navigate(`${origin}/#${route}`)
    // Vite sends the scripts after the page has loaded.
    const end = Date.now() + 20_000
    while (!(await view.evaluate('!!document.querySelector("main *")'))) {
      if (Date.now() > end) throw new Error('The app did not start.')
      await Bun.sleep(30)
    }
    await settle()
  }
  /** Runs the code and says in which functions the time went. */
  async function profile(code: string) {
    interface Profile {
      nodes: {
        id: number
        callFrame: { functionName: string; url: string }
        children?: number[]
      }[]
      samples: number[]
      timeDeltas: number[]
    }
    await view.cdp('Profiler.enable')
    await view.cdp('Profiler.start')
    const result = await view.evaluate(code)
    const { profile } = await view.cdp<{ profile: Profile }>('Profiler.stop')
    const nodes = new Map(profile.nodes.map((node) => [node.id, node]))
    const parents = new Map(
      profile.nodes.flatMap(({ id, children = [] }) =>
        children.map((child) => [child, id]),
      ),
    )
    const own = new Map<string, number>()
    const whole = new Map<string, number>()
    const add = (times: Map<string, number>, name: string, ms: number) =>
      times.set(name, (times.get(name) ?? 0) + ms)
    profile.samples.forEach((id, index) => {
      const ms = (profile.timeDeltas[index] ?? 0) / 1000
      const names = []
      for (let at: number | undefined = id; at; at = parents.get(at))
        names.push(nodes.get(at)?.callFrame.functionName || '(anonymous)')
      add(own, names[0]!, ms)
      for (const name of new Set(names)) add(whole, name, ms)
    })
    const list = (times: Map<string, number>) =>
      [...times]
        .toSorted(([, a], [, b]) => b - a)
        .slice(0, 40)
        .map(([name, ms]) => `${Math.round(ms)} ${name}`)
        .join(', ')
    return [
      String(result),
      `ms in the function itself: ${list(own)}`,
      `ms with what it calls: ${list(whole)}`,
    ].join('\n')
  }

  await open()
  console.log(`ok    started (${secondsSince(start)}s)`)
  if (values.slow) {
    await view.cdp('Emulation.setCPUThrottlingRate', { rate: 4 })
    await view.cdp('Network.enable')
    await view.cdp('Network.emulateNetworkConditions', {
      offline: false,
      latency: 100, // ms
      downloadThroughput: 200_000, // bytes per second
      uploadThroughput: 100_000,
    })
  }

  try {
    for (const action of positionals) {
      const begin = performance.now()
      const [name, ...rest] = action.split('=')
      const value = rest.join('=')
      if (name === 'shot') await shoot()
      else if (name === 'text') {
        await settle() // `wait` ends before the rest has loaded
        console.log(await readScreen())
      } else if (name === 'icons') console.log(await readIcons())
      else if (name === 'edges') console.log(await readEdges())
      else if (name === 'offline' || name === 'online')
        await view.evaluate(connectionScript(name === 'online'))
      else if (name === 'restart') {
        await view.evaluate('localStorage.clear()')
        await view.navigate('about:blank') // or only the hash would change
        await open()
      } else if (name === 'goto') await goto(toRoute(value))
      else if (name === 'wait') await waitFor(value, false)
      else if (name === 'waitlong') await waitFor(value, false, LONG_TIMEOUT_MS)
      else if (name === 'sleep') await Bun.sleep(Number(value) * 1000)
      else if (name === 'type') await view.type(value)
      else if (name === 'try') await tryClick(value)
      else if (name === 'field') await fillField(value)
      else if (name === 'file') await chooseFile(value)
      else if (name === 'press') {
        await view.press(value as Bun.WebView.VirtualKey)
        await settle()
      } else if (name === 'keys') {
        for (const key of value ? value.split(',') : []) {
          await view.evaluate(pressInPage(key))
          await settle()
        }
        if (!value) console.log(await view.evaluate(LIST_KEYS))
      } else if (name === 'eval') console.log(await view.evaluate(value))
      else if (name === 'profile') console.log(await profile(value))
      else if (name === 'answer') {
        const count = value === 'all' ? Infinity : Number(value)
        if (!(count > 0)) throw new Error('Use answer=5 or answer=all.')
        console.log(`${await answerCards(count)} answered`)
        await settle()
      } else if (name === 'click') {
        const { x, y } = await waitFor(value, true)
        await view.click(x, y)
        await settle()
      } else if (name === 'drag') {
        const [from = '', to = ''] = value.split('>')
        await drag(from, to)
      } else throw new Error(`Unknown action ${action}.\n\n${HELP}`)
      // long code would only repeat what was asked for
      const label = action.length > 60 ? `${action.slice(0, 60)}…` : action
      console.log(`ok    ${label} (${secondsSince(begin)}s)`)
    }
  } finally {
    await shoot()
    // also after a failed action, which they may explain
    for (const problem of new Set(problems)) console.log(`WARN  ${problem}`)
  }
  return problems.length === 0
}
