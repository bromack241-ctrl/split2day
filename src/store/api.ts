/**
 * 可选后端的客户端。
 *
 * 设计原则：**后端存在就用后端，不存在就用本地保险箱** —— 两种模式互不干扰。
 * 探测逻辑只在启动时跑一次，写进 authMode，整个生命周期不再变。
 */

const BASE = '/api'

export interface ServerInfo {
  ok: boolean
  users: number
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const text = await resp.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!resp.ok) {
    const msg = (data as { error?: string } | null)?.error || `请求失败（${resp.status}）`
    throw new Error(msg)
  }
  return data as T
}

/** 探测是否部署了后端。任何异常都当作「没有后端」。 */
export async function probeServer(): Promise<boolean> {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 1500)
    const resp = await fetch(`${BASE}/health`, { signal: ctrl.signal, credentials: 'same-origin' })
    clearTimeout(t)
    if (!resp.ok) return false
    const data = (await resp.json()) as ServerInfo
    return data?.ok === true
  } catch {
    return false
  }
}

export const api = {
  health: () => request<ServerInfo>('/health'),

  register: (username: string, password: string) =>
    request<{ ok: boolean; username: string }>('/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  login: (username: string, password: string) =>
    request<{ ok: boolean; username: string }>('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: () => request<{ ok: boolean }>('/logout', { method: 'POST' }),

  me: () => request<{ username: string; createdAt: string }>('/me'),

  loadPlan: () =>
    request<{ plan: string; planName: string; done: Record<string, string> }>('/plan'),

  savePlan: (plan: string, planName: string, done?: Record<string, string>) =>
    request<{ ok: boolean }>('/plan', {
      method: 'PUT',
      body: JSON.stringify({ plan, planName, done }),
    }),

  saveDone: (done: Record<string, string>) =>
    request<{ ok: boolean }>('/done', { method: 'PUT', body: JSON.stringify({ done }) }),
}