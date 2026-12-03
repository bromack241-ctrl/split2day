// 检查窄屏下有没有横向溢出，并指出是哪个元素撑破的
// node scripts/layout-check.cjs <url> <port> <width> <height>
const url = process.argv[2]
const port = Number(process.argv[3] || 9222)
const width = Number(process.argv[4] || 390)
const height = Number(process.argv[5] || 844)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = list.find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.onopen = res
    ws.onerror = () => rej(new Error('ws error'))
  })
  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m)
      pending.delete(m.id)
    }
  }
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id
      pending.set(mid, resolve)
      ws.send(JSON.stringify({ id: mid, method, params }))
    })
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    return r.result?.result?.value
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
  })
  await send('Page.navigate', { url })
  await sleep(3000)

  const result = await evaluate(`(() => {
    const vw = document.documentElement.clientWidth
    const sw = document.documentElement.scrollWidth
    const bad = []
    for (const el of document.querySelectorAll('*')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (r.right > vw + 1) {
        bad.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.getAttribute('class') || '').slice(0, 60),
          text: (el.textContent || '').trim().slice(0, 24),
          right: Math.round(r.right),
          width: Math.round(r.width),
        })
      }
    }
    return { vw, sw, overflow: sw > vw, count: bad.length, bad: bad.slice(0, 8) }
  })()`)

  console.log(`viewport ${result.vw} / scrollWidth ${result.sw} → ${result.overflow ? '溢出 ❌' : '不溢出 ✅'}`)
  if (result.count) {
    console.log(`越界元素 ${result.count} 个：`)
    for (const b of result.bad) {
      console.log(`  <${b.tag}> right=${b.right} w=${b.width} "${b.text}" .${b.cls}`)
    }
  }
  ws.close()
  process.exit(result.overflow ? 1 : 0)
}

main().catch((e) => {
  console.error('ERR', e.message)
  process.exit(2)
})