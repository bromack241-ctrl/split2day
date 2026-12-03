/**
 * 拆到天 · 可选后端
 *
 * 目标：一个文件、零第三方依赖、`node server/index.mjs` 就能跑起来。
 * 提供：用户名注册 / 登录 / 会话 cookie / 读写计划与打卡 / 静态托管 dist。
 *
 * 密码用 scrypt 加盐哈希存储，绝不明文；会话是 HMAC 签名的 HttpOnly cookie。
 * 数据落在 server/data/users.json（原子写：先写临时文件再 rename）。
 */
import { createServer } from 'node:http'
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { randomBytes, scrypt as scryptCb, createHmac, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { extname, join, normalize, resolve } from 'node:path'

const scrypt = promisify(scryptCb)

const PORT = Number(process.env.PORT || 8787)
const ROOT = resolve(process.cwd())
const DATA_DIR = join(ROOT, 'server', 'data')
const USERS_FILE = join(DATA_DIR, 'users.json')
const SECRET_FILE = join(DATA_DIR, 'secret.txt')
const DIST = join(ROOT, 'dist')

const SESSION_DAYS = 7
const COOKIE = 's2d_session'
const MIN_PW = 4

// ── 存储 ────────────────────────────────────────────────
/** @type {Record<string, {u:string, salt:string, hash:string, plan:string, done:object, planName:string, createdAt:string}>} */
let users = {}
let secret = ''

async function ensureDataDir() {
  if (!existsSync(DATA_DIR)) await mkdir(DATA_DIR, { recursive: true })
}

async function loadState() {
  await ensureDataDir()
  try {
    users = JSON.parse(await readFile(USERS_FILE, 'utf8'))
  } catch {
    users = {}
  }
  if (existsSync(SECRET_FILE)) {
    secret = (await readFile(SECRET_FILE, 'utf8')).trim()
  }
  if (!secret) {
    secret = randomBytes(32).toString('hex')
    await writeFile(SECRET_FILE, secret, 'utf8')
  }
}

async function persistUsers() {
  const tmp = `${USERS_FILE}.${process.pid}.tmp`
  await writeFile(tmp, JSON.stringify(users, null, 2), 'utf8')
  await rename(tmp, USERS_FILE)
}

// ── 密码与会话 ──────────────────────────────────────────
async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await scrypt(password, salt, 64)
  return { salt, hash: Buffer.from(key).toString('hex') }
}

async function verifyPassword(password, salt, hash) {
  const key = await scrypt(password, salt, 64)
  const a = Buffer.from(key)
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const mac = createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${mac}`
}

function verify(token) {
  if (!token || !token.includes('.')) return null
  const [body, mac] = token.split('.')
  const expect = createHmac('sha256', secret).update(body).digest('base64url')
  if (mac.length !== expect.length) return null
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(expect))) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!payload?.u || !payload?.exp || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

function parseCookies(req) {
  const raw = req.headers.cookie || ''
  const out = {}
  for (const part of raw.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function currentUser(req) {
  const payload = verify(parseCookies(req)[COOKIE])
  if (!payload) return null
  const rec = users[payload.u]
  if (!rec) return null
  return rec
}

function setSession(res, username) {
  const token = sign({ u: username, exp: Date.now() + SESSION_DAYS * 86400_000 })
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${
      SESSION_DAYS * 86400
    }`,
  )
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`)
}

// ── 工具 ────────────────────────────────────────────────
function json(res, status, body) {
  const buf = Buffer.from(JSON.stringify(body), 'utf8')
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-store',
  })
  res.end(buf)
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolveP, rejectP) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) {
        rejectP(new Error('body too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => {
      try {
        resolveP(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {})
      } catch {
        rejectP(new Error('invalid json'))
      }
    })
    req.on('error', rejectP)
  })
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
}

async function serveStatic(req, res, urlPath) {
  let p = urlPath === '/' ? '/index.html' : urlPath
  const file = normalize(join(DIST, p))
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end('403')
    return
  }
  try {
    const buf = await readFile(file)
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(buf)
  } catch {
    // 带扩展名的资源找不到就老实 404 —— 不能回 index.html，
    // 否则 .js / .md 请求会拿到 HTML，问题很难查
    if (extname(file)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('404')
      return
    }
    // SPA 兜底
    try {
      const buf = await readFile(join(DIST, 'index.html'))
      res.writeHead(200, { 'Content-Type': MIME['.html'] })
      res.end(buf)
    } catch {
      res.writeHead(404).end('dist/ 还没构建，先跑 npm run build')
    }
  }
}

// ── 路由 ────────────────────────────────────────────────
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`)
  const path = url.pathname

  if (!path.startsWith('/api/')) {
    return serveStatic(req, res, path)
  }

  try {
    // 健康检查：前端用它判断「有没有后端」
    if (path === '/api/health' && req.method === 'GET') {
      return json(res, 200, { ok: true, service: 'split2day', users: Object.keys(users).length })
    }

    if (path === '/api/register' && req.method === 'POST') {
      const { username, password } = await readBody(req)
      const u = String(username || '').trim()
      if (u.length < 2) return json(res, 400, { error: '用户名至少 2 个字符' })
      if (String(password || '').length < MIN_PW) return json(res, 400, { error: `密码至少 ${MIN_PW} 位` })
      if (users[u]) return json(res, 409, { error: '这个用户名已经被占用了' })

      const { salt, hash } = await hashPassword(password)
      // 新账号只给中性起始计划 —— 绝不能把「某个具体的计划」播种给别人
      let plan = ''
      try {
        plan = await readFile(join(DIST, 'plans', 'starter.md'), 'utf8')
      } catch {
        plan = ''
      }
      users[u] = {
        u,
        salt,
        hash,
        plan,
        planName: plan ? '起始模板' : '空计划',
        done: {},
        createdAt: new Date().toISOString(),
      }
      await persistUsers()
      setSession(res, u)
      return json(res, 200, { ok: true, username: u })
    }

    if (path === '/api/login' && req.method === 'POST') {
      const { username, password } = await readBody(req)
      const u = String(username || '').trim()
      const rec = users[u]
      if (!rec) return json(res, 401, { error: '用户名或密码不对' })
      const ok = await verifyPassword(String(password || ''), rec.salt, rec.hash)
      if (!ok) return json(res, 401, { error: '用户名或密码不对' })
      setSession(res, u)
      return json(res, 200, { ok: true, username: u })
    }

    if (path === '/api/logout' && req.method === 'POST') {
      clearSession(res)
      return json(res, 200, { ok: true })
    }

    const me = currentUser(req)

    if (path === '/api/me' && req.method === 'GET') {
      if (!me) return json(res, 401, { error: '未登录' })
      return json(res, 200, { username: me.u, createdAt: me.createdAt })
    }

    if (path === '/api/plan' && req.method === 'GET') {
      if (!me) return json(res, 401, { error: '未登录' })
      return json(res, 200, { plan: me.plan, planName: me.planName, done: me.done })
    }

    if (path === '/api/plan' && req.method === 'PUT') {
      if (!me) return json(res, 401, { error: '未登录' })
      const body = await readBody(req)
      if (typeof body.plan !== 'string') return json(res, 400, { error: 'plan 必须是字符串' })
      me.plan = body.plan
      if (typeof body.planName === 'string') me.planName = body.planName
      if (body.done && typeof body.done === 'object') me.done = body.done
      await persistUsers()
      return json(res, 200, { ok: true })
    }

    if (path === '/api/done' && req.method === 'GET') {
      if (!me) return json(res, 401, { error: '未登录' })
      return json(res, 200, { done: me.done })
    }

    if (path === '/api/done' && req.method === 'PUT') {
      if (!me) return json(res, 401, { error: '未登录' })
      const body = await readBody(req)
      if (!body.done || typeof body.done !== 'object') return json(res, 400, { error: 'done 必须是对象' })
      me.done = body.done
      await persistUsers()
      return json(res, 200, { ok: true })
    }

    return json(res, 404, { error: '没有这个接口' })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === 'invalid json' || msg === 'body too large') return json(res, 400, { error: '请求体不合法' })
    console.error('[api]', msg)
    return json(res, 500, { error: '服务器出错了' })
  }
})

await loadState()
server.listen(PORT, '0.0.0.0', () => {
  console.log(`拆到天后端已启动：http://127.0.0.1:${PORT}`)
  console.log(`数据目录：${DATA_DIR}`)
  console.log(`现有账号：${Object.keys(users).length} 个`)
  if (!existsSync(DIST)) console.log('提示：dist/ 还没构建，先跑 npm run build')
})