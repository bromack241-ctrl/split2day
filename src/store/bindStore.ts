import { get, set } from 'idb-keyval'

/**
 * 「临时绑定」：用户把 B 站视频绑到某个任务上，不需要去改计划文件。
 * 这样第一次用的人可以立刻体验到「视频就在旁边」，而不是先去学 YAML。
 */
export type BindMap = Record<string, string> // taskId → bvid

let cache: BindMap = {}
let loaded = false

export async function loadBinds(): Promise<BindMap> {
  if (loaded) return cache
  try {
    cache = (await get<BindMap>('s2d:binds')) ?? {}
  } catch {
    cache = {}
  }
  loaded = true
  return cache
}

export function getBinds(): BindMap {
  return { ...cache }
}

export function getBind(taskId: string): string | undefined {
  return cache[taskId]
}

export function setBind(taskId: string, bvid: string): void {
  cache = { ...cache, [taskId]: bvid }
  void set('s2d:binds', cache)
}

export function removeBind(taskId: string): void {
  const next = { ...cache }
  delete next[taskId]
  cache = next
  void set('s2d:binds', cache)
}

/** 从任意输入里抠出 BV 号：支持纯 BV、完整 URL、带参数的 URL */
export function extractBvid(input: string): string | null {
  const s = input.trim()
  if (!s) return null
  const m = /(BV[0-9A-Za-z]{10})/.exec(s)
  if (m) return m[1]
  // 也接受纯数字 av 号之外的短链，这里只做提示，不做解析
  return null
}

export function isValidBvid(bvid: string): boolean {
  return /^BV[0-9A-Za-z]{10}$/.test(bvid)
}