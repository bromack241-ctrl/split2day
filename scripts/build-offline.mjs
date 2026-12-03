// 把 dist-offline/ 打成一个可以在 file:// 下双击打开的 HTML。
// 产物：split2day-offline.html —— 换电脑、拷手机、断网都能用。
//
// 两个必须照顾到的坑：
//   1. file:// 的 origin 是 null，浏览器会拦掉 <script type="module">，所以产物必须是普通 script（IIFE）
//   2. 普通 script 会「立即执行」，所以必须搬到 </body> 之前，否则 Vue 挂载时 #app 还不存在
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const dist = resolve(root, 'dist-offline')
const htmlPath = resolve(dist, 'index.html')

if (!existsSync(htmlPath)) {
  console.error('找不到 dist-offline/index.html，先跑：vite build -c vite.config.offline.ts')
  process.exit(1)
}

let html = readFileSync(htmlPath, 'utf8')

// ── 1) CSS 内联到 head
html = html.replace(/<link[^>]+rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_m, href) => {
  const css = readFileSync(resolve(dist, href), 'utf8')
  return `<style>\n${css}\n</style>`
})

// ── 2) 把外链脚本抽出来，稍后统一放到 </body> 前
const scripts = []
html = html.replace(/<script[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_m, src) => {
  scripts.push(readFileSync(resolve(dist, src), 'utf8'))
  return ''
})

// ── 3) 清掉离线版用不到/会报 CORS 的引用
html = html
  .replace(/<link[^>]+rel="modulepreload"[^>]*>/g, '')
  .replace(/<link[^>]+rel="manifest"[^>]*>/g, '')

// ── 4) 计划内联，运行时不再发任何 fetch
//    优先用你自己的计划（plans/ 目录不在 public 里，公网访问不到）；
//    没有就用中性起始模板。
const candidates = [
  process.env.S2D_PLAN,
  resolve(root, 'plans/我的计划-2027.md'),
  resolve(root, 'public/plans/starter.md'),
].filter(Boolean)

let planPath = ''
for (const c of candidates) {
  if (existsSync(c)) {
    planPath = c
    break
  }
}
if (!planPath) {
  console.error('找不到可内联的计划文件')
  process.exit(1)
}
const planText = readFileSync(planPath, 'utf8')
const safePlan = JSON.stringify(planText).replace(/<\//g, '<\\/')
const planScript = `<script>window.__S2D_PLAN_TEXT__ = ${safePlan};</script>`
console.log(`内联计划：${planPath.replace(root + '\\', '').replace(root + '/', '')}`)

// ── 5) 计划脚本 + 应用脚本一起放到 </body> 前（顺序不能反）
//
// 内联普通 script 有两个会被 HTML 解析器吃掉的序列，必须转义：
//   · `</script`  → 会提前闭合标签
//   · `<!--`      → 在 classic script 里会被当成「单行注释」的开始（HTML 遗留规则）
//     Vue 内部有一处 ssrRender 占位字符串就是 "<!---->"，不转义会直接语法错误。
//     `\!` 在字符串 / 正则 / 模板字符串里都等价于 `!`，所以转义是安全的。
function inlineSafe(code) {
  return code.replace(/<!--/g, '<\\!--').replace(/<\/script/gi, '<\\/script')
}

const appScripts = scripts.map((code) => `<script>\n${inlineSafe(code)}\n</script>`).join('\n')

if (!scripts.length) {
  console.error('没内联到任何 JS，检查产物文件名是否匹配')
  process.exit(1)
}

// 注意：这里必须用「函数式替换」。压缩后的代码里全是 `$`，
// 一旦把它拼进 replace 的字符串参数，`$&` / `$1` 会被当成替换模式，
// 结果就是把代码里的 `$` 换成了匹配到的 `</body>`（真实踩过这个坑）。
html = html.replace(/<\/body>/, () => `  ${planScript}\n  ${appScripts}\n  </body>`)

const outPath = resolve(root, 'split2day-offline.html')
writeFileSync(outPath, html, 'utf8')

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0)
console.log(`已生成 split2day-offline.html（${kb} KB，内联脚本 ${scripts.length} 个）`)
console.log(`脚本位置：${html.indexOf(planScript) > html.indexOf('<div id="app">') ? 'body 末尾 ✅' : '位置不对 ❌'}`)