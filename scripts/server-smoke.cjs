// 服务端模式烟测：首页要登录 → 注册 → 进应用 → 退出 → 再登录
// node scripts/server-smoke.cjs <url> <port> <username> <password>
const url = process.argv[2]
const port = Number(process.argv[3] || 9222)
const USER = process.argv[4] || 'uitest'
const PW = process.argv[5] || 's2d-ui-2026'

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
    if (r.result?.exceptionDetails) throw new Error('eval error: ' + JSON.stringify(r.result.exceptionDetails))
    return r.result?.result?.value
  }

  const results = []
  const check = (name, cond, detail = '') => {
    results.push({ name, ok: !!cond })
    console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
  }
  const text = () => evaluate('document.body.innerText')
  const click = (label) =>
    evaluate(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(label)})
      if (!b) return 'no-button'
      b.click(); return 'ok'
    })()`)
  const fillBy = (selector, value) =>
    evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)})
      if (!el) return 'no-input'
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(el, ${JSON.stringify(value)})
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return 'ok'
    })()`)

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.navigate', { url })
  await sleep(3500)

  let t = await text()
  check('检测到后端，显示账号登录', t.includes('用你的账号登录'), '')
  check('首屏看不到任务', !t.includes('本周负荷'))
  check('首屏不是本地密码锁', !t.includes('先给你的计划设一个密码'))

  // 切到注册
  await click('还没有账号？注册一个')
  await sleep(400)
  t = await text()
  check('能切到注册模式', t.includes('注册一个账号'))

  await fillBy('input[type=text]', USER)
  await fillBy('input[type=password]', PW)
  await sleep(300)
  await click('注册并进入')
  await sleep(3000)

  t = await text()
  check('注册后进入应用', t.includes('本周负荷'), '')
  check('显示云端用户名', t.includes(USER), '')
  check('新账号拿到的是起始模板（不是别人的计划）', t.includes('还没导入'))
  check('顶栏是「退出」', t.includes('退出'))

  // 退出
  await click('退出')
  await sleep(1500)
  t = await text()
  check('退出后回到登录页', t.includes('用你的账号登录'))
  check('退出后看不到任务', !t.includes('本周负荷'))

  // 再登录
  await fillBy('input[type=text]', USER)
  await fillBy('input[type=password]', PW)
  await sleep(300)
  await click('登录')
  await sleep(3000)
  t = await text()
  check('重新登录成功', t.includes('本周负荷'))

  const failed = results.filter((r) => !r.ok)
  console.log(`\n${results.length - failed.length}/${results.length} 通过${failed.length ? ' ❌' : ' ✅'}`)
  ws.close()
  process.exit(failed.length ? 1 : 0)
}

main().catch((e) => {
  console.error('烟测异常：', e.message)
  process.exit(2)
})