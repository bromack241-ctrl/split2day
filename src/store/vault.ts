import { get, set, del } from 'idb-keyval'

/**
 * 本地保险箱。
 *
 * 这个应用没有后端，所以「登录」不是服务器鉴权，而是「本地解锁」：
 *   · 计划文本用 PBKDF2 派生密钥 + AES-GCM 加密后存在 IndexedDB
 *   · 密码本身不存任何形式（连哈希都不存），只用来派生密钥
 *   · 解锁 = 解密成功；密码错 = GCM 校验不过，拿不到明文
 *
 * 结论：别人拿到这台机器的浏览器存储，没有密码也解不开计划。
 */

const KEY_VAULT = 's2d:vault'
const KEY_SESSION = 's2d:session-plan' // 仅本标签页，用于刷新免重输

const ITERATIONS = 310_000
const MIN_PASSWORD = 4

export interface VaultBlob {
  v: 1
  iter: number
  salt: string // base64
  iv: string // base64
  ct: string // base64
  createdAt: string
}

/**
 * 解锁后把派生出来的密钥留在内存里，这样改了计划可以直接重新加密回保险箱，
 * 不用再让用户输一次密码。注意：存的是 CryptoKey（不可导出），不是密码。
 */
let sessionKey: CryptoKey | null = null
let sessionMeta: { salt: string; iter: number } | null = null

function b64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function unb64(s: string): Uint8Array {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function cryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && !!crypto.subtle
}

async function deriveKey(password: string, salt: Uint8Array, iter: number): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: iter, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function loadVault(): Promise<VaultBlob | null> {
  try {
    const v = await get<VaultBlob>(KEY_VAULT)
    return v && v.v === 1 ? v : null
  } catch {
    return null
  }
}

export async function hasVault(): Promise<boolean> {
  return (await loadVault()) !== null
}

/** 用密码把计划文本锁进保险箱 */
export async function createVault(password: string, planText: string): Promise<void> {
  if (!cryptoAvailable()) {
    throw new Error('这个浏览器环境不支持加密（Web Crypto 不可用），无法设置密码。')
  }
  if (password.length < MIN_PASSWORD) {
    throw new Error(`密码至少 ${MIN_PASSWORD} 位。`)
  }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, ITERATIONS)
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    new TextEncoder().encode(planText),
  )
  const blob: VaultBlob = {
    v: 1,
    iter: ITERATIONS,
    salt: b64(salt),
    iv: b64(iv),
    ct: b64(ct),
    createdAt: new Date().toISOString(),
  }
  await set(KEY_VAULT, blob)
  sessionKey = key
  sessionMeta = { salt: b64(salt), iter: ITERATIONS }
}

/** 解锁：返回计划明文；密码错会抛错 */
export async function unlockVault(password: string): Promise<string> {
  const blob = await loadVault()
  if (!blob) throw new Error('本机还没有设置过密码。')
  if (!cryptoAvailable()) {
    throw new Error('这个浏览器环境不支持解密（Web Crypto 不可用）。')
  }
  const key = await deriveKey(password, unb64(blob.salt), blob.iter)
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(blob.iv) as unknown as BufferSource },
      key,
      unb64(blob.ct) as unknown as BufferSource,
    )
    sessionKey = key
    sessionMeta = { salt: blob.salt, iter: blob.iter }
    return new TextDecoder().decode(plain)
  } catch {
    throw new Error('密码不对。')
  }
}

/** 用会话内的密钥把新计划重新加密写回保险箱（改计划时用，不用再输密码） */
export async function rewriteVault(planText: string): Promise<boolean> {
  if (!sessionKey || !sessionMeta) return false
  const blob = await loadVault()
  if (!blob) return false
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    sessionKey,
    new TextEncoder().encode(planText),
  )
  await set(KEY_VAULT, { ...blob, iv: b64(iv), ct: b64(ct) })
  return true
}

export function hasSessionKey(): boolean {
  return sessionKey !== null
}

/** 改密码：用旧密码解出来，再用新密码重新锁 */
export async function changePassword(oldPassword: string, newPassword: string): Promise<string> {
  const plan = await unlockVault(oldPassword)
  await createVault(newPassword, plan)
  return plan
}

export async function destroyVault(): Promise<void> {
  await del(KEY_VAULT)
  sessionKey = null
  sessionMeta = null
  sessionClear()
}

/** 同标签页刷新免重输（关掉标签页就没了） */
export function sessionSave(planText: string): void {
  try {
    sessionStorage.setItem(KEY_SESSION, planText)
  } catch {
    /* 隐私模式下可能抛错，忽略 */
  }
}

export function sessionLoad(): string | null {
  try {
    return sessionStorage.getItem(KEY_SESSION)
  } catch {
    return null
  }
}

export function sessionClear(): void {
  try {
    sessionStorage.removeItem(KEY_SESSION)
  } catch {
    /* ignore */
  }
}

/** 导出加密备份（可以拷到另一台设备，用同一个密码导入） */
export function exportVaultJson(blob: VaultBlob): string {
  return JSON.stringify({ split2day: 'vault', ...blob }, null, 2)
}

export async function importVaultJson(json: string): Promise<void> {
  const data = JSON.parse(json) as VaultBlob & { split2day?: string }
  if (data.split2day !== 'vault' || data.v !== 1 || !data.ct) {
    throw new Error('这不是拆到天的加密备份文件。')
  }
  await set(KEY_VAULT, {
    v: 1,
    iter: data.iter || ITERATIONS,
    salt: data.salt,
    iv: data.iv,
    ct: data.ct,
    createdAt: data.createdAt || new Date().toISOString(),
  })
}