// 验证 file:// 下 IndexedDB 能不能用（决定离线单文件的打卡能不能持久）
// node scripts/offline-persist-test.cjs <port>
const port = Number(process.argv[2] || 9222)
const FILE_URL = 'file:///D:/%E5%A4%A7%E8%82%A5%E9%B1%BC/split2day/split2day-offline.html'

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
  await send('Page.navigate', { url: FILE_URL })
  await sleep(3500)

  const hasIDB = await evaluate('typeof indexedDB !== "undefined"')
  console.log('indexedDB 对象存在:', hasIDB)

  const openOk = await evaluate(`new Promise((resolve) => {
    try {
      const req = indexedDB.open('__probe__', 1)
      req.onsuccess = () => { req.result.close(); resolve('open-ok') }
      req.onerror = () => resolve('open-error: ' + (req.error && req.error.name))
      req.onblocked = () => resolve('blocked')
      setTimeout(() => resolve('timeout'), 2500)
    } catch (e) { resolve('throw: ' + e.message) }
  })`)
  console.log('indexedDB.open 结果:', openOk)

  // 真实行为：勾第一个任务，刷新，看还在不在
  const clicked = await evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label')?.includes('标记'))
    if (!b) return 'no-checkbox'
    b.click(); return 'clicked'
  })()`)
  console.log('点击第一个任务:', clicked)
  await sleep(1200)
  const beforeReload = await evaluate('document.body.innerText')
  const doneBefore = /已完成\s+1\//.test(beforeReload)

  await send('Page.reload')
  await sleep(3500)
  const afterReload = await evaluate('document.body.innerText')
  const doneAfter = /已完成\s+1\//.test(afterReload)

  console.log('勾选后立刻显示已完成:', doneBefore)
  console.log('刷新后仍然记得:', doneAfter)
  console.log(doneAfter ? '→ 打卡能持久化 ✅' : '→ 刷新即丢（file:// 下存储不可用）❌')

  ws.close()
  process.exit(0)
}

main().catch((e) => {
  console.error('ERR', e.message)
  process.exit(1)
})