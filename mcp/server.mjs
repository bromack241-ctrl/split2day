/**
 * 拆到天 · MCP Server（stdio 传输，零第三方依赖）
 *
 * 让 Claude Desktop / Cursor 直接读写你的学习计划：
 *   - plan_today   今天该做什么
 *   - plan_toggle  把某条任务标记完成 / 撤销
 *   - plan_search  按关键词搜任务
 *   - plan_summary 整体进度与本周负荷
 *
 * 用法（先跑起来后端 `npm run server`）：
 *   S2D_USER=你的用户名 S2D_PASS=你的密码 node mcp/server.mjs
 *
 * MCP 的 stdio 传输是「一行一个 JSON-RPC 消息」，不需要 Content-Length 头。
 */
import { createInterface } from 'node:readline'

const API = process.env.S2D_API || 'http://127.0.0.1:8787'
const USER = process.env.S2D_USER || ''
const PASS = process.env.S2D_PASS || ''

const PROTOCOL = '2024-11-05'
const SERVER_INFO = { name: 'split2day', version: '1.0.0' }

let cookie = ''
let loggedIn = false

// ── 后端调用 ────────────────────────────────────────────
async function apiCall(path, init = {}) {
  const resp = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers || {}),
    },
    credentials: 'same-origin',
  })
  const setCookie = resp.headers.get('set-cookie')
  if (setCookie) cookie = setCookie.split(';')[0]
  const text = await resp.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!resp.ok) throw new Error(data?.error || `HTTP ${resp.status}`)
  return data
}

async function ensureLogin() {
  if (loggedIn) return
  if (!USER || !PASS) {
    throw new Error(
      '还没登录。请设置环境变量 S2D_USER / S2D_PASS，例如：\n' +
        '  S2D_USER=你的用户名 S2D_PASS=你的密码 node mcp/server.mjs',
    )
  }
  await apiCall('/api/login', { method: 'POST', body: JSON.stringify({ username: USER, password: PASS }) })
  loggedIn = true
}

// ── 计划解析 ────────────────────────────────────────────
// 直接复用项目里已经装好的 yaml 库。之前手写正则解析 frontmatter，
// 碰到块状写法（- id: / title: 分行）就漏字段，实测翻过车。
import { parse as parseYaml } from 'yaml'

function parsePlan(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text || '')
  if (!m) return null
  try {
    const data = parseYaml(m[1]) || {}
    const tasks = (data.tasks || [])
      .map((t) => ({
        id: t?.id,
        title: t?.title,
        phase: t?.phase,
        date: t?.date || t?.repeat?.from,
        est: t?.est,
      }))
      .filter((t) => t.id && t.title)
    return { title: data.title || '未命名计划', tasks }
  } catch {
    return null
  }
}

function isoToday() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// ── 工具实现 ────────────────────────────────────────────
const tools = {
  plan_today: {
    description: '查看今天的学习任务（不传日期就用今天）。',
    inputSchema: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD，默认今天' } },
    },
    async run({ date }) {
      await ensureLogin()
      const d = date || isoToday()
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      if (!plan) return `计划解析失败，原文前 200 字：\n${(data.plan || '').slice(0, 200)}`
      const todays = plan.tasks.filter((t) => t.date === d)
      const done = data.done || {}
      const lines = todays.map((t) => {
        const key = `${t.id}#${d}`
        return `${done[key] ? '✅' : '⬜'} ${t.title}${t.est ? `（${t.est}）` : ''}\n    id: ${t.id}`
      })
      return `《${plan.title}》 ${d}\n\n` + (lines.length ? lines.join('\n') : '这一天没有安排任务。')
    },
  },

  plan_summary: {
    description: '整体进度、连续打卡天数、本周负荷。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      await ensureLogin()
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      const done = data.done || {}
      const total = Object.keys(done).length
      const dates = [...new Set(plan.tasks.map((t) => t.date).filter(Boolean))].sort()
      return [
        `计划：${plan.title}`,
        `任务条目：${plan.tasks.length} 个，覆盖 ${dates.length} 天（${dates[0] || '?'} → ${dates.at(-1) || '?'}）`,
        `已打卡：${total} 条`,
        `今天：${isoToday()}`,
      ].join('\n')
    },
  },

  plan_toggle: {
    description: '把某条任务标记完成 / 撤销完成。参数 id 是任务 id，date 是它的日期。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '任务 id，例如 p0-1' },
        date: { type: 'string', description: 'YYYY-MM-DD，默认今天' },
      },
      required: ['id'],
    },
    async run({ id, date }) {
      await ensureLogin()
      const d = date || isoToday()
      const key = `${id}#${d}`
      const data = await apiCall('/api/plan')
      const done = { ...(data.done || {}) }
      const now = !done[key]
      if (now) done[key] = new Date().toISOString()
      else delete done[key]
      await apiCall('/api/done', { method: 'PUT', body: JSON.stringify({ done }) })
      return `${now ? '已标记完成' : '已撤销'}：${key}`
    },
  },

  plan_search: {
    description: '按关键词搜索计划里的任务。',
    inputSchema: {
      type: 'object',
      properties: { keyword: { type: 'string' }, limit: { type: 'number' } },
      required: ['keyword'],
    },
    async run({ keyword, limit }) {
      await ensureLogin()
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      const kw = String(keyword).toLowerCase()
      const hits = plan.tasks.filter((t) => t.title.toLowerCase().includes(kw)).slice(0, limit || 10)
      if (!hits.length) return `没有标题包含「${keyword}」的任务。`
      return hits.map((t) => `- ${t.date || '(重复)'} ${t.title}  [${t.id}]`).join('\n')
    },
  },
}

// ── JSON-RPC over stdio ─────────────────────────────────
function reply(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n')
}

function replyError(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n')
}

async function handle(msg) {
  const { id, method, params } = msg

  if (method === 'initialize') {
    return reply(id, {
      protocolVersion: PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
    })
  }
  if (method === 'notifications/initialized') return
  if (method === 'ping') return reply(id, {})

  if (method === 'tools/list') {
    return reply(id, {
      tools: Object.entries(tools).map(([name, t]) => ({
        name,
        description: t.description,
        inputSchema: t.inputSchema,
      })),
    })
  }

  if (method === 'tools/call') {
    const name = params?.name
    const impl = tools[name]
    if (!impl) return replyError(id, -32601, `没有这个工具：${name}`)
    try {
      const text = await impl.run(params?.arguments || {})
      return reply(id, { content: [{ type: 'text', text }] })
    } catch (e) {
      return reply(id, {
        content: [{ type: 'text', text: `出错了：${e.message}` }],
        isError: true,
      })
    }
  }

  return replyError(id, -32601, `不支持的方法：${method}`)
}

const rl = createInterface({ input: process.stdin })

// 每个请求都在排队处理：stdin 关闭时不能立刻退出，
// 否则最后一批工具调用会被直接掐断（这个坑实测踩过）
let inflight = 0
let closing = false

function maybeExit() {
  if (closing && inflight === 0) {
    setTimeout(() => process.exit(0), 30)
  }
}

rl.on('line', (line) => {
  const s = line.trim()
  if (!s) return
  let msg
  try {
    msg = JSON.parse(s)
  } catch {
    return
  }
  inflight++
  handle(msg)
    .catch(() => {})
    .finally(() => {
      inflight--
      maybeExit()
    })
})

rl.on('close', () => {
  closing = true
  maybeExit()
})

// 启动时打一行到 stderr（stdout 只能放协议消息）
process.stderr.write(`[split2day-mcp] 已启动 · API=${API} · user=${USER || '(未设置)'}\n`)