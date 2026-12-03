// 通过 CDP 做一次真实交互烟测：打开抽屉、点勾选、看时间轴
// 用法：node scripts/smoke.cjs http://127.0.0.1:4173/ 9222
const url = process.argv[2] || 'http://127.0.0.1:4173/'
const port = Number(process.argv[3] || 9222)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = targets.find((t) => t.type === 'page')
  if (!page) throw new Error('找不到 page target')

  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.onopen = res
    ws.onerror = () => rej(new Error('ws error'))
  })

  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg)
      pending.delete(msg.id)
    }
  }
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id
      pending.set(mid, resolve)
      ws.send(JSON.stringify({ id: mid, method, params }))
    })

  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    })
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails))
    return r.result?.result?.value
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.navigate', { url })
  await sleep(3500)

  // 有密码锁之后，先保证进入已解锁状态（首次则设置密码，之后用同一个密码解锁）
  const PW = process.env.S2D_PW || 's2d-smoke-2026'
  const bodyText = () => evaluate('document.body.innerText')
  const fillPw = () =>
    evaluate(`(() => {
      const inputs = [...document.querySelectorAll('input[type=password]')]
      if (!inputs.length) return 'no-input'
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      inputs.forEach((el) => { setter.call(el, ${JSON.stringify('__PW__')}); el.dispatchEvent(new Event('input', { bubbles: true })) })
      return inputs.length
    })()`.replace('__PW__', PW))
  const clickByName = (label) =>
    evaluate(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify('__L__')})
      if (!b) return 'no-button'
      b.click(); return 'ok'
    })()`.replace('__L__', label))

  let boot = await bodyText()
  if (boot.includes('先给你的计划设一个密码')) {
    await fillPw()
    await sleep(200)
    await clickByName('设置并进入')
    await sleep(2500)
  } else if (boot.includes('输入密码解锁')) {
    await fillPw()
    await sleep(200)
    await clickByName('解锁')
    await sleep(2500)
  }

  const results = []
  const check = (name, cond, detail = '') => {
    results.push({ name, ok: !!cond, detail })
    console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
  }

  const text = await evaluate('document.body.innerText')
  check('页面渲染出计划标题', text.split('\n')[1]?.trim().length > 2, text.split('\n')[1]?.trim().slice(0, 24))
  check('渲染出今日任务', /项任务/.test(text))
  check('渲染出本周负荷', text.includes('本周负荷'))
  check('没有卡在加载中', !text.includes('加载中…'))

  // 打开资源抽屉
  const opened = await evaluate(`(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => b.textContent.includes('个资源'))
    if (!btns.length) return 'no-button'
    btns[0].click()
    return 'clicked'
  })()`)
  check('找到资源按钮', opened === 'clicked', String(opened))
  await sleep(600)

  const drawerText = await evaluate('document.body.innerText')
  check('抽屉已弹出', drawerText.includes('标记完成') || drawerText.includes('已完成（点一下撤销）'))
  check('抽屉里有绑定视频输入框', drawerText.includes('绑定视频'))

  // 保证起点是「未完成」：上一次跑留下的勾选会影响断言
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('已完成（点一下撤销）'))
    if (b) b.click()
    return true
  })()`)
  await sleep(400)

  // 在抽屉里点"标记完成"，回到列表应该出现已完成
  const toggled = await evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '标记完成')
    if (!b) return 'no-toggle'
    b.click(); return 'ok'
  })()`)
  check('抽屉内可点完成', toggled === 'ok', String(toggled))
  await sleep(500)
  const afterToggle = await evaluate('document.body.innerText')
  check('状态变为已完成', afterToggle.includes('已完成（点一下撤销）'))

  // 关闭抽屉，切到时间轴
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '关闭')
    if (b) b.click()
    return true
  })()`)
  await sleep(400)
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '时间轴')
    if (b) b.click(); return true
  })()`)
  await sleep(600)
  const tl = await evaluate('document.body.innerText')
  check('时间轴视图可用', tl.includes('计划跨度') && tl.includes('你现在在第'))
  check('时间轴列出阶段与完成率', (tl.match(/\d+%/g) || []).length >= 2, `${(tl.match(/\d+%/g) || []).length} 个百分比`)

  // 回到今天视图，确认勾选状态持久
  await evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '今天')
    if (b) b.click(); return true
  })()`)
  await sleep(500)
  const backToday = await evaluate('document.body.innerText')
  check('回到今天视图', backToday.includes('项任务'))
  check('勾选状态仍在', backToday.includes('已完成 1/'))

  const failed = results.filter((r) => !r.ok)
  console.log(`\n${results.length - failed.length}/${results.length} 通过${failed.length ? ' ❌' : ' ✅'}`)
  ws.close()
  process.exit(failed.length ? 1 : 0)
}

main().catch((e) => {
  console.error('烟测异常：', e.message)
  process.exit(2)
})