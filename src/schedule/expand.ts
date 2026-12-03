import type { Plan, Task, TaskInstance } from '../types/plan'
import { eachDate, isoWeekday } from '../utils/date'

/** "2h" / "40m" / "1.5h" / "90" / "90min" → 分钟 */
export function parseDuration(input?: string, fallback = 30): number {
  if (!input) return fallback
  const s = input.trim().toLowerCase()
  const m = /^([\d.]+)\s*(h|hr|hour|小时|m|min|minute|分钟)?$/.exec(s)
  if (!m) return fallback
  const n = Number(m[1])
  if (!Number.isFinite(n) || n <= 0) return fallback
  const unit = m[2] ?? ''
  if (unit.startsWith('h') || unit === '小时') return Math.round(n * 60)
  return Math.round(n)
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} 分钟`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m === 0 ? `${h} 小时` : `${h} 小时 ${m} 分`
}

function makeInstance(task: Task, date: string): TaskInstance {
  return {
    key: `${task.id}#${date}`,
    task,
    date,
    at: task.repeat?.at ?? task.at ?? '20:00',
    estMin: parseDuration(task.est),
  }
}

/** 把 plan 展开成「每一天有哪些待办」 */
export function expandPlan(plan: Plan): TaskInstance[] {
  const out: TaskInstance[] = []

  for (const task of plan.tasks) {
    if (task.repeat) {
      const { from, to, days } = task.repeat
      const allow = days && days.length ? new Set(days) : null
      for (const d of eachDate(from, to)) {
        if (allow && !allow.has(isoWeekday(d))) continue
        out.push(makeInstance(task, d))
      }
    } else if (task.date) {
      out.push(makeInstance(task, task.date))
    }
  }

  out.sort((a, b) => (a.date === b.date ? a.at.localeCompare(b.at) : a.date.localeCompare(b.date)))
  return out
}

export function groupByDate(instances: TaskInstance[]): Map<string, TaskInstance[]> {
  const map = new Map<string, TaskInstance[]>()
  for (const it of instances) {
    const arr = map.get(it.date)
    if (arr) arr.push(it)
    else map.set(it.date, [it])
  }
  return map
}

export function minutesOn(instances: TaskInstance[], date: string): number {
  return instances.filter((i) => i.date === date).reduce((s, i) => s + i.estMin, 0)
}