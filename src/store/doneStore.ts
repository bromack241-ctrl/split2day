import { get, set } from 'idb-keyval'
import type { DoneMap } from '../types/plan'

const KEY_DONE = 's2d:done'
const KEY_PLAN_TEXT = 's2d:plan-text'
const KEY_PLAN_NAME = 's2d:plan-name'

let cache: DoneMap = {}
let loaded = false
let saveTimer: number | undefined

/**
 * 打卡记录：所有数据都留在浏览器本地（IndexedDB），没有账号、没有后端。
 * 换设备靠「导出 / 导入 JSON」。
 */
export async function loadDone(): Promise<DoneMap> {
  if (loaded) return cache
  try {
    const v = (await get<DoneMap>(KEY_DONE)) ?? {}
    cache = v
  } catch {
    cache = {}
  }
  loaded = true
  return cache
}

export function getDoneSnapshot(): DoneMap {
  return { ...cache }
}

export function isDone(key: string): boolean {
  return Boolean(cache[key])
}

export function toggleDone(key: string): boolean {
  if (cache[key]) {
    delete cache[key]
  } else {
    cache[key] = new Date().toISOString()
  }
  schedulePersist()
  return Boolean(cache[key])
}

export function setDone(key: string, value: boolean): void {
  if (value) cache[key] = new Date().toISOString()
  else delete cache[key]
  schedulePersist()
}

function schedulePersist() {
  if (saveTimer !== undefined) window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    void set(KEY_DONE, { ...cache })
  }, 150)
}

export async function persistDoneNow(): Promise<void> {
  await set(KEY_DONE, { ...cache })
}

export function replaceDone(next: DoneMap): void {
  cache = { ...next }
  loaded = true
  void set(KEY_DONE, { ...cache })
}

/** 用户导入过的计划原文（优先于内置默认计划） */
export async function loadSavedPlanText(): Promise<{ text: string; name: string } | null> {
  try {
    const text = await get<string>(KEY_PLAN_TEXT)
    if (!text) return null
    const name = (await get<string>(KEY_PLAN_NAME)) ?? 'imported.md'
    return { text, name }
  } catch {
    return null
  }
}

export async function savePlanText(text: string, name: string): Promise<void> {
  await set(KEY_PLAN_TEXT, text)
  await set(KEY_PLAN_NAME, name)
}

export async function clearSavedPlanText(): Promise<void> {
  await set(KEY_PLAN_TEXT, undefined)
  await set(KEY_PLAN_NAME, undefined)
}