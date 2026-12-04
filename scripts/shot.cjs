// 用 CDP 截图：支持先点某个按钮再截，用来拍抽屉打开的样子
// node scripts/shot.cjs <url> <port> <out.png> [要点击的按钮文字]
const url = process.argv[2]
const port = Number(process.argv[3] || 9222)
const out = process.argv[4] || 'shot.png'
const clickText = process.argv[5] || ''
const fs = require('node:fs')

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
  const evaluate = (expression) =>
    send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width: Number(process.env.S2D_W || 1280),
    height: Number(process.env.S2D_H || 960),
    deviceScaleFactor: Number(process.env.S2D_SCALE || 1),
    mobile: Number(process.env.S2D_W || 1280) < 600,
  })
  await send('Page.navigate', { url })
  await sleep(3500)

  // 可选：自动通过密码锁（S2D_PW）
  const PW = process.env.S2D_PW || ''
  if (PW) {
    const boot = await evaluate('document.body.innerText').then((r) => r.result?.result?.value || '')
    if (boot.includes('先给你的计划设一个密码') || boot.includes('输入密码解锁')) {
      await evaluate(`(() => {
        const inputs = [...document.querySelectorAll('input[type=password]')]
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
        inputs.forEach((el) => { setter.call(el, ${JSON.stringify(PW)}); el.dispatchEvent(new Event('input', { bubbles: true })) })
        const btn = [...document.querySelectorAll('button')].find(x => /设置并进入|解锁/.test(x.textContent))
        if (btn) btn.click()
        return true
      })()`)
      await sleep(2600)
    }
  }

  if (clickText) {
    await evaluate(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(clickText)}))
      if (b) b.click()
      return !!b
    })()`)
    await sleep(1200)
  }

  // 可选：往「绑定视频」输入框里填一个 BV 号并提交，用来截「视频能播」的图
  const bvid = process.argv[6] || ''
  if (bvid) {
    await evaluate(`(() => {
      const inp = document.querySelector('input[placeholder*="BV"]')
      if (!inp) return 'no-input'
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(inp, ${JSON.stringify(bvid)})
      inp.dispatchEvent(new Event('input', { bubbles: true }))
      const btn = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '绑定')
      if (btn) btn.click()
      return 'ok'
    })()`)
    await sleep(3000)
  }

  const shot = await send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log('saved', out)
  ws.close()
  process.exit(0)
}

main().catch((e) => {
  console.error('ERR', e.message)
  process.exit(1)
})