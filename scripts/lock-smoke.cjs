// 密码锁流程烟测：首访空白 → 设密码 → 进入 → 清会话 → 锁屏 → 错密码 → 对密码 → 手动锁定
// node scripts/lock-smoke.cjs <url> <port> <password>
const url = process.argv[2]
const port = Number(process.argv[3] || 9222)
const PW = process.argv[4] || 's2d-test-2026'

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
    if (r.result?.exceptionDetails) {
      throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || 'eval error'))
    }
    return r.result?.result?.value
  }

  const results = []
  const check = (name, cond, detail = '') => {
    results.push({ name, ok: !!cond })
    console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
  }

  const text = () => evaluate('document.body.innerText')

  const fill = (selector, value) =>
    evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)})
      if (!el) return 'no-input'
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(el, ${JSON.stringify(value)})
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return 'ok'
    })()`)

  const clickText = (label) =>
    evaluate(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(label)})
      if (!b) return 'no-button'
      b.click()
      return 'ok'
    })()`)

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.navigate', { url })
  await sleep(3500)

  // 1) 首访：只有锁屏/设置，看不到任何计划内容
  let t = await text()
  check('首访显示设置密码引导', t.includes('先给你的计划设一个密码'), '')
  check('首访看不到任务卡', !t.includes('本周负荷') && !t.includes('项任务'))
  check('首访看不到任何计划内容', !/已完成\s+\d+\/\d+/.test(t))

  // 2) 设置密码 → 进入
  await fill('input[type=password]', PW)
  await fill('input[type=password]:nth-of-type(1)', PW)
  await evaluate(`(() => {
    const inputs = [...document.querySelectorAll('input[type=password]')]
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    inputs.forEach((el) => { setter.call(el, ${JSON.stringify(PW)}); el.dispatchEvent(new Event('input', { bubbles: true })) })
    return inputs.length
  })()`)
  await sleep(300)
  await clickText('设置并进入')
  await sleep(2500)
  t = await text()
  check('设完密码进入应用', t.includes('本周负荷'), '')
  check('进入后看到起始模板（本地首次不播种别人的计划）', t.includes('还没导入'))
  check('出现「锁定」按钮', t.includes('锁定'))

  // 3) 清会话（等价于别人新开一个标签页）→ 应该回到锁屏
  await evaluate('sessionStorage.clear()')
  await send('Page.reload')
  await sleep(3000)
  t = await text()
  check('新会话回到锁屏', t.includes('输入密码解锁'), '')
  check('锁屏下没有任务卡', !t.includes('本周负荷'))

  // 4) 错密码
  await fill('input[type=password]', 'wrong-password-123')
  await sleep(200)
  await clickText('解锁')
  await sleep(2000)
  t = await text()
  check('错密码给出提示', t.includes('密码不对'), '')
  check('错密码进不去', !t.includes('本周负荷'))

  // 5) 正确密码
  await fill('input[type=password]', PW)
  await sleep(200)
  await clickText('解锁')
  await sleep(2000)
  t = await text()
  check('对密码能进入', t.includes('本周负荷'))

  // 6) 手动锁定
  await clickText('锁定')
  await sleep(800)
  t = await text()
  check('点锁定回到锁屏', t.includes('输入密码解锁'))
  check('锁定后任务卡消失', !t.includes('本周负荷'))

  const failed = results.filter((r) => !r.ok)
  console.log(`\n${results.length - failed.length}/${results.length} 通过${failed.length ? ' ❌' : ' ✅'}`)
  ws.close()
  process.exit(failed.length ? 1 : 0)
}

main().catch((e) => {
  console.error('烟测异常：', e.message)
  process.exit(2)
})