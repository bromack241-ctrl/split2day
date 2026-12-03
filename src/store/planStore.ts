import { computed, reactive, ref } from 'vue'
import type { DoneMap, Plan, Resource, TaskInstance } from '../types/plan'
import { parsePlan } from '../parser/parsePlan'
import { expandPlan, groupByDate } from '../schedule/expand'
import { calcProgress, phaseProgress } from '../schedule/progress'
import { todayISO } from '../utils/date'
import {
  clearSavedPlanText,
  getDoneSnapshot,
  loadDone,
  loadSavedPlanText,
  replaceDone,
  savePlanText,
  toggleDone as toggleDoneRaw,
} from './doneStore'
import { getBinds, loadBinds, removeBind, setBind, type BindMap } from './bindStore'
import {
  createVault,
  loadVault,
  rewriteVault,
  sessionClear,
  sessionLoad,
  sessionSave,
  unlockVault,
} from './vault'
import { api, probeServer } from './api'

const DEFAULT_PLAN_URL = `${import.meta.env.BASE_URL}plans/starter.md`

export type AppMode = 'boot' | 'setup' | 'locked' | 'unlocked'
/** local = 本地密码锁（没有后端）· server = 用户名登录（检测到后端） */
export type AuthMode = 'local' | 'server'

/**
 * 浏览器隐私模式 / 无头环境里，IndexedDB 有可能既不成功也不失败，一直挂着。
 * 这里给每次读取加个超时兜底，保证「界面」永远能出来 —— 打卡记录丢了是小事，
 * 打开页面一片空白是大事。
 */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    p.catch(() => fallback),
    new Promise<T>((resolve) => window.setTimeout(() => resolve(fallback), ms)),
  ])
}

/** 全局单例状态（这个应用只有一个计划，不需要更复杂的状态管理） */
const state = reactive({
  ready: false,
  /** boot: 启动中 · setup: 首次设置密码 · locked: 锁屏 · unlocked: 已解锁 */
  mode: 'boot' as AppMode,
  authMode: 'local' as AuthMode,
  serverUser: '',
  plan: null as Plan | null,
  instances: [] as TaskInstance[],
  done: {} as DoneMap,
  error: '',
  sourceName: '',
  selectedDate: todayISO(),
  drawerKey: '' as string,
  binds: {} as BindMap,
  tick: 0,
})

export const drawerOpen = ref(false)
export const showImport = ref(false)

async function applyText(text: string, name: string) {
  const res = parsePlan(text)
  if (!res.ok) {
    state.error = `${name} 解析失败：\n${res.error}`
    return false
  }
  state.plan = res.plan
  state.instances = expandPlan(res.plan)
  state.sourceName = name
  state.error = ''
  if (res.plan.start && !state.instances.some((i) => i.date === todayISO())) {
    const future = state.instances.find((i) => i.date >= todayISO())
    const past = [...state.instances].reverse().find((i) => i.date <= todayISO())
    state.selectedDate = future?.date ?? past?.date ?? todayISO()
  }
  state.tick++
  return true
}

async function afterUnlock(text: string, name: string, doneOverride?: DoneMap): Promise<boolean> {
  const ok = await applyText(text, name)
  if (!ok) return false
  state.done = doneOverride ?? (await withTimeout(loadDone(), 1200, {}))
  state.mode = 'unlocked'
  state.ready = true
  return true
}

/** 服务端模式下把打卡记录推上去（防抖，别每勾一下就发一次请求） */
let doneTimer: number | undefined
function pushDoneDebounced() {
  if (state.authMode !== 'server') return
  if (doneTimer !== undefined) window.clearTimeout(doneTimer)
  doneTimer = window.setTimeout(() => {
    void api.saveDone(state.done).catch(() => {
      /* 网络抖动就算了，下次操作会再推一次 */
    })
  }, 600)
}

/** 把当前计划写回「它该待的地方」：服务端或本地保险箱 */
async function persistPlan(text: string, name: string) {
  if (state.authMode === 'server') {
    try {
      await api.savePlan(text, name, state.done)
    } catch {
      /* 离线时静默失败，界面仍然可用 */
    }
    return
  }
  await persistVault(text)
}

export async function bootstrap() {
  state.binds = await withTimeout(loadBinds(), 1200, {})

  // ① 离线单文件：计划内联在 HTML 里。这个文件本身就在你自己的设备上，
  //    所以直接进，不套锁。
  const embedded = (globalThis as { __S2D_PLAN_TEXT__?: string }).__S2D_PLAN_TEXT__
  if (embedded) {
    await afterUnlock(embedded, '内置计划（离线版）')
    return
  }

  // ② 有没有后端？一次探测决定整个生命周期用哪种登录方式
  const hasServer = await probeServer()
  state.authMode = hasServer ? 'server' : 'local'

  if (hasServer) {
    try {
      const me = await api.me()
      const data = await api.loadPlan()
      state.serverUser = me.username
      const ok = await afterUnlock(data.plan, `云端 · ${me.username}`, data.done ?? {})
      if (ok) return
    } catch {
      /* 没登录或拉取失败 → 回登录页 */
    }
    state.mode = 'locked'
    state.ready = true
    return
  }

  // ③ 没有后端：本地保险箱
  const vault = await withTimeout(loadVault(), 1500, null)
  if (vault) {
    const cached = sessionLoad()
    if (cached) {
      const ok = await afterUnlock(cached, '本机保险箱')
      if (ok) return
    }
    state.mode = 'locked'
    state.ready = true
    return
  }

  // ④ 什么都没设过 —— 首屏留给「设置密码」
  state.mode = 'setup'
  state.ready = true
}

// ── 服务端模式：注册 / 登录 ──────────────────────────
export async function serverRegister(username: string, password: string) {
  state.error = ''
  await api.register(username, password)
  state.serverUser = username
  const data = await api.loadPlan()
  const ok = await afterUnlock(data.plan, `云端 · ${username}`, data.done ?? {})
  if (!ok) throw new Error(state.error)
}

export async function serverLogin(username: string, password: string) {
  state.error = ''
  await api.login(username, password)
  state.serverUser = username
  const data = await api.loadPlan()
  const ok = await afterUnlock(data.plan, `云端 · ${username}`, data.done ?? {})
  if (!ok) throw new Error(state.error)
}

/** 首次设置密码：把「已有的计划」锁进去（优先用之前导入过的，其次内置示例） */
export async function setupPassword(password: string) {
  state.error = ''
  const saved = await withTimeout(loadSavedPlanText(), 1500, null)
  let text = saved?.text ?? ''
  if (!text) {
    const resp = await fetch(DEFAULT_PLAN_URL)
    text = await resp.text()
  }
  await createVault(password, text)
  sessionSave(text)
  await afterUnlock(text, '本机保险箱')
}

/** 解锁 */
export async function unlock(password: string) {
  state.error = ''
  const text = await unlockVault(password)
  sessionSave(text)
  const ok = await afterUnlock(text, '本机保险箱')
  if (!ok) throw new Error(state.error)
}

/** 立即上锁：清掉内存里的计划与打卡记录 */
export function lockNow() {
  sessionClear()
  if (state.authMode === 'server') {
    void api.logout().catch(() => {
      /* 忽略 */
    })
    state.serverUser = ''
  }
  state.plan = null
  state.instances = []
  state.done = {}
  state.sourceName = ''
  state.drawerKey = ''
  state.error = ''
  state.mode = 'locked'
  drawerOpen.value = false
  showImport.value = false
}

/** 改计划后同步回保险箱（用会话内保存的密钥，不用再输一次密码） */
async function persistVault(text: string) {
  try {
    await rewriteVault(text)
  } catch {
    /* 没有会话密钥（比如离线版）就跳过 */
  }
}

export async function importPlanText(text: string, name: string) {
  const ok = await applyText(text, name)
  if (ok) {
    await savePlanText(text, name)
    await persistPlan(text, name)
  }
  return ok
}

export async function resetToDefault() {
  await clearSavedPlanText()
  const resp = await fetch(DEFAULT_PLAN_URL)
  const text = await resp.text()
  await applyText(text, '内置示例计划')
  await persistPlan(text, '内置示例计划')
}

export function toggleDone(key: string) {
  toggleDoneRaw(key)
  state.done = getDoneSnapshot()
  state.tick++
  pushDoneDebounced()
}

export function isKeyDone(key: string) {
  // 必须读 reactive 的 state.done，不能读 doneStore 里的普通对象，
  // 否则 computed 不会重新求值 —— 勾了以后卡片不会变
  return Boolean(state.done[key])
}

export function exportBackup(): string {
  return JSON.stringify(
    { version: 1, plan: state.sourceName, done: state.done, exportedAt: new Date().toISOString() },
    null,
    2,
  )
}

export function importBackup(json: string) {
  const data = JSON.parse(json) as { done?: DoneMap }
  if (data.done && typeof data.done === 'object') {
    replaceDone(data.done)
    state.done = getDoneSnapshot()
    state.tick++
    return true
  }
  return false
}

export function setSelectedDate(d: string) {
  state.selectedDate = d
}

export function bindVideo(taskId: string, bvid: string) {
  setBind(taskId, bvid)
  state.binds = getBinds()
  state.tick++
}

export function unbindVideo(taskId: string) {
  removeBind(taskId)
  state.binds = getBinds()
  state.tick++
}

export function openDrawer(key: string) {
  state.drawerKey = key
  drawerOpen.value = true
}

export function closeDrawer() {
  drawerOpen.value = false
}

export const store = state

export const todayInstances = computed(() => state.instances.filter((i) => i.date === state.selectedDate))

export const byDate = computed(() => groupByDate(state.instances))

export const progress = computed(() =>
  calcProgress(state.instances, state.done, todayISO(), state.plan?.phases),
)

export const phasesProgress = computed(() =>
  state.plan ? phaseProgress(state.plan, state.instances, state.done) : [],
)

export const drawerInstance = computed(() =>
  state.instances.find((i) => i.key === state.drawerKey) ?? null,
)

/** 抽屉里要展示的资源：计划里写的 + 用户自己绑的 */
export const drawerResources = computed<Resource[]>(() => {
  const item = drawerInstance.value
  if (!item) return []
  const fromPlan = item.task.res ?? []
  const bound = state.binds[item.task.id]
  const merged = [...fromPlan]
  if (bound && !fromPlan.some((r) => r.kind === 'bili' && r.bvid === bound)) {
    merged.unshift({ kind: 'bili', bvid: bound, title: '我绑定的视频' })
  }
  return merged
})

export function boundBvid(taskId: string): string | undefined {
  return state.binds[taskId]
}