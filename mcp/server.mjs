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
async function rawApiCall(path, init = {}) {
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
  if (!resp.ok) {
    const err = new Error(data?.error || `HTTP ${resp.status}`)
    err.status = resp.status
    throw err
  }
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
  await rawApiCall('/api/login', { method: 'POST', body: JSON.stringify({ username: USER, password: PASS }) })
  loggedIn = true
}

/**
 * 带会话的调用：遇到 401（cookie 过期 / 后端重启换了 secret）自动重登并重试一次。
 * 只重试一次，密码错误时不会死循环。
 */
async function apiCall(path, init = {}) {
  await ensureLogin()
  try {
    return await rawApiCall(path, init)
  } catch (e) {
    if (e?.status !== 401) throw e
    loggedIn = false
    cookie = ''
    await ensureLogin()
    return rawApiCall(path, init)
  }
}

// ── 计划解析 ────────────────────────────────────────────
// 直接复用项目里已经装好的 yaml 库。之前手写正则解析 frontmatter，
// 碰到块状写法（- id: / title: 分行）就漏字段，实测翻过车。
import { parse as parseYaml } from 'yaml'

// YAML 里未加引号的日期可能被解析成 Date，统一成 YYYY-MM-DD
function toISODate(v) {
  if (!v) return undefined
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const s = String(v).trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined
}

function parseRepeat(r) {
  if (!r || typeof r !== 'object') return undefined
  const from = toISODate(r.from)
  const to = toISODate(r.to)
  if (!from || !to || to < from) return undefined
  const days = Array.isArray(r.days) ? r.days.map(Number).filter((n) => n >= 1 && n <= 7) : []
  return { from, to, days }
}

function parsePlan(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text || '')
  if (!m) return null
  try {
    const data = parseYaml(m[1]) || {}
    const tasks = (Array.isArray(data.tasks) ? data.tasks : [])
      .map((t) => ({
        id: t?.id != null ? String(t.id) : '',
        title: t?.title != null ? String(t.title) : '',
        phase: t?.phase,
        date: toISODate(t?.date),
        repeat: parseRepeat(t?.repeat),
        est: t?.est,
      }))
      .filter((t) => t.id && t.title && (t.date || t.repeat))
    return { title: data.title || '未命名计划', tasks }
  } catch {
    return null
  }
}

// ── 日期与展开（与 src/schedule/expand.ts、progress.ts 语义保持一致） ─────
const pad = (n) => String(n).padStart(2, '0')
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function fromISO(s) {
  const [y, mo, d] = s.split('-').map(Number)
  return new Date(y, mo - 1, d)
}

function addDays(s, n) {
  const d = fromISO(s)
  d.setDate(d.getDate() + n)
  return fmt(d)
}

/** 1 = 周一 … 7 = 周日 */
function isoWeekday(s) {
  const w = fromISO(s).getDay()
  return w === 0 ? 7 : w
}

/** 某条任务是否安排在日期 d */
function occursOn(t, d) {
  if (t.date) return t.date === d
  const r = t.repeat
  if (!r || d < r.from || d > r.to) return false
  return !r.days.length || r.days.includes(isoWeekday(d))
}

function tasksOn(plan, d) {
  return plan.tasks.filter((t) => occursOn(t, d))
}

/** 展开成全部实例 { key, task, date } */
function expandPlan(plan) {
  const out = []
  for (const t of plan.tasks) {
    if (t.date) {
      out.push({ key: `${t.id}#${t.date}`, task: t, date: t.date })
      continue
    }
    let cur = t.repeat.from
    for (let guard = 0; cur <= t.repeat.to && guard < 5000; guard++, cur = addDays(cur, 1)) {
      if (occursOn(t, cur)) out.push({ key: `${t.id}#${cur}`, task: t, date: cur })
    }
  }
  out.sort((a, b) => a.date.localeCompare(b.date))
  return out
}

/** "2h" / "40m" / "1.5h" / "90" → 分钟（同 expand.ts） */
function parseDuration(input, fallback = 30) {
  if (!input) return fallback
  const m = /^([\d.]+)\s*(h|hr|hour|小时|m|min|minute|分钟)?$/.exec(String(input).trim().toLowerCase())
  if (!m) return fallback
  const n = Number(m[1])
  if (!Number.isFinite(n) || n <= 0) return fallback
  const unit = m[2] ?? ''
  return unit.startsWith('h') || unit === '小时' ? Math.round(n * 60) : Math.round(n)
}

/** 连续打卡天数（同 progress.ts：今天没做完不算断，没安排的日子跳过） */
function calcStreak(instances, done, today) {
  const byDate = new Map()
  for (const i of instances) {
    const arr = byDate.get(i.date)
    if (arr) arr.push(i)
    else byDate.set(i.date, [i])
  }
  const earliest = instances[0]?.date
  if (!earliest) return 0
  let cursor = today
  const todays = byDate.get(today) ?? []
  if (todays.length && !todays.every((i) => done[i.key])) cursor = addDays(today, -1)
  let streak = 0
  for (let guard = 0; guard < 400 && cursor >= earliest; guard++) {
    const items = byDate.get(cursor)
    if (items?.length) {
      if (!items.every((i) => done[i.key])) break
      streak++
    }
    cursor = addDays(cursor, -1)
  }
  return streak
}

const NO_PLAN = (raw) =>
  `还没有可用的计划（未导入或 frontmatter 解析失败）。原文前 200 字：\n${(raw || '').slice(0, 200)}`

function isoToday() {
  return fmt(new Date())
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
      const d = toISODate(date) || isoToday()
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      if (!plan) return NO_PLAN(data.plan)
      const todays = tasksOn(plan, d)
      const done = data.done || {}
      const lines = todays.map((t) => {
        const key = `${t.id}#${d}`
        return `${done[key] ? '✅' : '⬜'} ${t.title}${t.est ? `（${t.est}）` : ''}${t.repeat ? ' [重复]' : ''}\n    id: ${t.id}`
      })
      return `《${plan.title}》 ${d}\n\n` + (lines.length ? lines.join('\n') : '这一天没有安排任务。')
    },
  },

  plan_summary: {
    description: '整体进度（已完成/总实例）、今天完成情况、连续打卡天数、本周（周一至周日）任务数与预计时长。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      if (!plan) return NO_PLAN(data.plan)
      const done = data.done || {}
      const today = isoToday()
      const inst = expandPlan(plan)
      const doneCount = inst.filter((i) => done[i.key]).length
      const todayItems = inst.filter((i) => i.date === today)
      const monday = addDays(today, -(isoWeekday(today) - 1))
      const sunday = addDays(monday, 6)
      const week = inst.filter((i) => i.date >= monday && i.date <= sunday)
      const weekMin = week.reduce((s, i) => s + parseDuration(i.task.est), 0)
      const weekDone = week.filter((i) => done[i.key]).length
      const pct = inst.length ? Math.round((doneCount / inst.length) * 100) : 0
      return [
        `计划：${plan.title}`,
        `任务：${plan.tasks.length} 条定义 → 展开 ${inst.length} 次（${inst[0]?.date || '?'} → ${inst.at(-1)?.date || '?'}）`,
        `总进度：${doneCount}/${inst.length}（${pct}%）`,
        `今天 ${today}：${todayItems.filter((i) => done[i.key]).length}/${todayItems.length}`,
        `连续打卡：${calcStreak(inst, done, today)} 天`,
        `本周（${monday} → ${sunday}）：${week.length} 次任务，已完成 ${weekDone}，预计 ${Math.round((weekMin / 60) * 10) / 10} 小时`,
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
      const d = toISODate(date) || isoToday()
      const key = `${id}#${d}`
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      const task = plan?.tasks.find((t) => t.id === String(id))
      if (plan && !task) return `计划里没有 id 为「${id}」的任务。`
      if (task && !occursOn(task, d)) return `任务「${task.title}」在 ${d} 没有安排，未改动。`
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
      const data = await apiCall('/api/plan')
      const plan = parsePlan(data.plan)
      if (!plan) return NO_PLAN(data.plan)
      const kw = String(keyword ?? '').toLowerCase()
      const n = Math.max(1, Math.min(100, Number(limit) || 10))
      const hits = plan.tasks.filter((t) => t.title.toLowerCase().includes(kw)).slice(0, n)
      if (!hits.length) return `没有标题包含「${keyword}」的任务。`
      return hits
        .map((t) => {
          const when = t.date || `重复 ${t.repeat.from}→${t.repeat.to}${t.repeat.days.length ? ` 周${t.repeat.days.join('/')}` : ''}`
          return `- ${when} ${t.title}  [${t.id}]`
        })
        .join('\n')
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