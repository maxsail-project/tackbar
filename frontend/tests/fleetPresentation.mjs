// Fleet presentation regression with synthetic API fixtures. Run after `npm run build`: node tests/maneuverEvidence.mjs
// Uses an installed Chromium browser (TACKBAR_TEST_BROWSER overrides Edge),
// native CDP and synthetic API fixtures. External networking is blocked.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { preview } from 'vite'

const profile = await mkdtemp(join(tmpdir(), 'tackbar-fleet-browser-'))
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
const delay = (ms) => new Promise((done) => setTimeout(done, ms))
let browser, socket, closeBrowser
try {
  const browserPath = process.env.TACKBAR_TEST_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  browser = spawn(browserPath, ['--headless=new', '--no-first-run', '--disable-gpu', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' })
  let port
  for (let i = 0; i < 100; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch { await delay(100) }
  }
  assert.ok(port, 'Chromium debugging started')
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  socket = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl)
  await new Promise((done, reject) => { socket.onopen = done; socket.onerror = reject })
  let sequence = 0
  const pending = new Map()
  const send = (method, params = {}) => new Promise((done, reject) => {
    const id = ++sequence
    pending.set(id, { done, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.method === 'Runtime.exceptionThrown') console.error(JSON.stringify(message.params.exceptionDetails))
    if (message.id) {
      const entry = pending.get(message.id)
      pending.delete(message.id)
      message.error ? entry.reject(message.error) : entry.done(message.result)
    }
    if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params
      const local = request.url.startsWith(origin + '/') || /^(data|blob):/.test(request.url)
      void send(local ? 'Fetch.continueRequest' : 'Fetch.failRequest', { requestId, ...(!local ? { errorReason: 'BlockedByClient' } : {}) })
    }
  }
  closeBrowser = () => send('Browser.close')
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
    return result.result.value
  }
  const waitFor = async (expression) => {
    for (let i = 0; i < 100; i++) { if (await evaluate(`!!(${expression})`)) return; await delay(100) }
    throw new Error(`Timed out: ${expression}; page: ${await evaluate('document.body.innerText')}`)
  }
  const key = async (key, code, virtual, text) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: virtual, ...(text ? { text, unmodifiedText: text } : {}) })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: virtual })
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: String.raw`
    const start = '2031-01-01T10:00:00Z', end = '2031-01-01T10:10:00Z'
    const names = { a: 'Alpha', b: 'Bravo', c: 'Long contextual boat identity ESP 123456789', d: 'Partial', e: 'Unavailable' }
    const activities = Object.keys(names).map(id => ({ id, source: 'test', device_name: '', original_filename: id + '.gpx', start_time: start, end_time: end, sample_count: 601, sailor: { id, name: names[id], display_label: names[id], email: id + '@example.test' }, boat: null }))
    const nativeFetch = window.fetch.bind(window)
    window.fetch = async (input, options) => {
      const url = String(input)
      if (!url.startsWith('/api/')) return nativeFetch(input, options)
      const id = url.match(/activities\/([^/]+)/)?.[1]
      let body
      if (url.endsWith('/track')) {
        if (id === 'e') return new Response('{}', { status: 404 })
        body = { activity_id: id, samples: Array.from({ length: 601 }, (_, i) => {
          // Opposing displacement within each family produces both signed contributions.
          const factor = id === 'b' ? 1.5 : id === 'c' ? .7 : 1
          const north = i <= 350 ? i : 350 + (i - 350) * .5
          return { utc: new Date(Date.parse(start) + i * 1000).toISOString(), lat: 40 + north * .0001 * factor, lon: 3, dist: i === 0 ? 0 : 14 * factor, sog: 6, cog: i <= 350 ? 0 : 90, hdg: null, heel: null, trim: null }
        }).filter((_, i) => id !== 'd' || i >= 180) }
      } else if (url.endsWith('/maneuvers')) body = { activity_id: id, status: 'unavailable', detector_mode: null, signal_basis: [], maneuvers: [] }
      else if (url.endsWith('/courses')) body = { courses: [] }
      else if (url.endsWith('/race-timer-events')) body = { activities: [] }
      else if (url.endsWith('/temporary-share')) body = { path: '/q/test', expires_at: '2032-01-01T00:00:00Z' }
      else body = { start_time: start, end_time: end, activities, location_label: null, location_country: null, historical_conditions: { hourly: [{ time: start, wind_direction_10m_deg: 0 }], provenance: { provider: 'test' } }, session_access_expires_at: '2032-01-01T00:00:00Z', temporary_access_expires_at: '2032-01-01T00:00:00Z' }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
  ` })
  const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
  const screenshotDir = process.env.TACKBAR_TEST_SCREENSHOTS
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true })
  for (const route of ['s', 'q']) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url: `${origin}/${route}/test` })
    await waitFor(`document.querySelector('#analysis-fleet-button') && document.querySelector('.analysis-window__timeline')`)
    await evaluate(`{ const s = document.querySelector('select[aria-label="Compare"]'); s.value = 'b'; s.dispatchEvent(new Event('change', { bubbles: true })) }`)
    await waitFor(`document.querySelector('.analysis-window__timeline--comparison')`)
    // Restrict the real shared Analysis Window with its existing drag gesture.
    const timeline = await evaluate(`(() => { const el = document.querySelector('.analysis-window__timeline'); el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return { x:r.x, y:r.y + r.height / 2, width:r.width } })()`)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: timeline.x + timeline.width * .1, y: timeline.y, button: 'left', clickCount: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: timeline.x + timeline.width * .9, y: timeline.y, button: 'left', buttons: 1 })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: timeline.x + timeline.width * .9, y: timeline.y, button: 'left', clickCount: 1 })
    await click('#analysis-fleet-button')
    await waitFor(`document.querySelectorAll('[data-fleet-chart-row]').length === 5`)
    assert.equal(await evaluate(`document.querySelector('.fleet-analysis__explain').textContent`), 'Progress measures effective advance on the wind axis; Distance sailed is the real track distance.')
    for (const width of [1440, 768, 375, 320]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 1100, deviceScaleFactor: 1, mobile: width < 768 })
      for (const [index, kind] of ['progress', 'delta', 'distance', 'sog'].entries()) {
        await evaluate(`document.querySelectorAll('[aria-label="Fleet chart"] button')[${index}].click()`)
        await waitFor(`document.querySelector('[data-fleet-chart="${kind}"]')`)
        await evaluate(`document.querySelector('.fleet-analysis').scrollIntoView({block:'start'})`)
        // Wait for ResizeObserver and a rendered frame before reading rectangles.
        await evaluate(`new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))`)
        const layout = await evaluate(`(() => {
          const rect = el => { const r = el.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height} }
          const labels = [...document.querySelectorAll('.fleet-chart__tick-label')].map(rect)
          const overlaps = labels.some((a,i) => labels.slice(i+1).some(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top))
          const buttons = [...document.querySelectorAll('.fleet-analysis button')].map(rect)
          const tables = [...document.querySelectorAll('.fleet-analysis__table')].map(rect)
          const passive = rect(document.querySelector('[data-fleet-activity="a"] .fleet-analysis__identity'))
          const active = document.querySelector('[aria-label="Fleet analysis interval"] button[aria-pressed="true"]')
          const axis = rect(document.querySelector('.fleet-chart__axis-plot'))
          const plots = [...document.querySelectorAll('.fleet-chart__plot')].map(rect)
          return { overflow: document.documentElement.scrollWidth > innerWidth, overlaps, buttons, tables, passive, axis, plots,
            checkmark:getComputedStyle(active,'::before').content, selectedBackground:getComputedStyle(active).backgroundColor,
            order:[...document.querySelectorAll('[data-fleet-chart-row]')].map(el=>el.dataset.fleetChartRow),
            values:document.querySelector('.fleet-chart__rows').textContent }
        })()`)
        assert.equal(layout.overflow, false, `${route} ${width} ${kind}: no page overflow`)
        assert.equal(layout.overlaps, false, `${route} ${width} ${kind}: no tick collision`)
        assert.ok(layout.buttons.every(r => r.height >= 44 && r.width >= 44), `${width}: touch targets`)
        assert.ok(layout.passive.height < 44, `${width}: passive row avoids the Start identity cascade`)
        assert.ok(layout.tables[1].top >= layout.tables[0].bottom, 'Sailing follows Progress')
        assert.ok(layout.plots.every(r => Math.abs(r.left - layout.axis.left) < 1 && Math.abs(r.width - layout.axis.width) < 1), 'Shared plot and axis geometry')
        assert.ok(['none', 'normal'].includes(layout.checkmark), 'No Fleet checkmark')
        assert.equal(layout.selectedBackground, 'rgb(237, 245, 246)', 'Viewer selected palette')
        assert.deepEqual(layout.order, ['a', 'b', 'c', 'd', 'e'])
        if (kind === 'progress') assert.match(layout.values, /Total \+\d{4} m/, 'Four-digit signed readings exercised')
        if (screenshotDir) {
          const clip = await evaluate(`(() => { const r = document.querySelector('.fleet-analysis').getBoundingClientRect(); return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1} })()`)
          const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip })
          await writeFile(join(screenshotDir, `${route}-${width}-${kind}.png`), Buffer.from(shot.data, 'base64'))
        }
      }
      console.log(`PASS /${route}/ ${width}px: four charts, geometry, table order, targets, palette, overflow and tick labels`)
    }
    // A genuinely narrow plot can occur independently of the viewport width.
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
    await click('[aria-label="Fleet chart"] button')
    await evaluate(`document.querySelector('.fleet-chart').style.width = '340px'`)
    await evaluate(`new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))`)
    assert.equal(await evaluate(`(() => {
      const labels = [...document.querySelectorAll('.fleet-chart__tick-label')].map(el=>el.getBoundingClientRect())
      return !labels.some((a,i)=>labels.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))
    })()`), true, 'Measured labels avoid collision on a 116px plot')
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('.fleet-chart__tick-label')).some(el=>parseFloat(el.style.top)>4)`), true, 'Narrow plot exercises vertical label lanes')
    assert.equal(await evaluate(`(() => {
      const bar = document.querySelector('[data-fleet-chart-row="a"] .fleet-chart__seg--downwind')
      const zero = Number(document.querySelector('[data-fleet-chart-row="a"] .fleet-chart__zero').getAttribute('x1'))
      return Number(bar.getAttribute('x')) < zero && Math.abs(Number(bar.getAttribute('x')) + Number(bar.getAttribute('width')) - zero) < .001
    })()`), true, 'Negative contribution ends at zero from the left')
    await evaluate(`document.querySelector('.fleet-chart').style.removeProperty('width')`)
    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 1100, deviceScaleFactor: 1, mobile: true })
    // Keyboard selection/focus plus persistent state, then a touch selection of the other scope.
    await evaluate(`document.querySelector('[aria-label="Fleet analysis interval"] button:last-child').focus()`)
    await key('Tab', 'Tab', 9)
    await key('Tab', 'Tab', 9)
    await key('Tab', 'Tab', 9)
    assert.equal(await evaluate(`document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'`), true, 'Visible keyboard focus')
    await evaluate(`document.querySelector('[aria-label="Fleet chart"] button').focus()`)
    await key('Enter', 'Enter', 13, '\r')
    await waitFor(`document.querySelector('[data-fleet-chart="progress"]')`)
    await send('Emulation.setTouchEmulationEnabled', { enabled: true })
    const point = await evaluate(`(() => { const el = document.querySelector('[aria-label="Fleet analysis interval"] button:last-child'); el.scrollIntoView({block:'center'}); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2} })()`)
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await waitFor(`document.querySelector('[aria-label="Fleet analysis interval"] button:last-child').getAttribute('aria-pressed') === 'true'`)
    await send('Emulation.setTouchEmulationEnabled', { enabled: false })
    console.log(`PASS /${route}/ keyboard focus/Enter and touch scope selection`)
  }
} finally {
  if (closeBrowser) await Promise.race([closeBrowser().catch(() => {}), delay(1000)])
  socket?.close()
  browser?.kill()
  await new Promise((done) => server.httpServer.close(done))
  assert.equal(dirname(resolve(profile)), resolve(tmpdir()))
  assert.ok(basename(profile).startsWith('tackbar-fleet-browser-'))
  await rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
}
