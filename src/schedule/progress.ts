import type { DoneMap, Plan, TaskInstance } from '../types/plan'
import { addDays, todayISO } from '../utils/date'

export interface Progress {
  total: number
  done: number
  ratio: number
  /** 今天完成 / 今天应做 */
  todayDone: number
  todayTotal: number
  /** 连续打卡天数（今天没做也算，只要昨天做了就继续） */
  streak: number
}

export function calcProgress(
  instances: TaskInstance[],
  done: DoneMap,
  today: string = todayISO(),
  phases?: Plan['phases'],
): Progress {
  const total = instances.length
  const doneCount = instances.filter((i) => done[i.key]).length

  const todayItems = instances.filter((i) => i.date === today)
  const todayDone = todayItems.filter((i) => done[i.key]).length

  // 连续天数：从今天往回数，某天有任务且全做完（或没任务）就继续
  const byDate = new Map<string, TaskInstance[]>()
  for (const i of instances) {
    const arr = byDate.get(i.date)
    if (arr) arr.push(i)
    else byDate.set(i.date, [i])
  }
  let streak = 0
  let cursor = today
  // 今天还没做不算断，从昨天开始允许跳过今天
  const todayItemsAll = byDate.get(today) ?? []
  const todayAllDone = todayItemsAll.length > 0 && todayItemsAll.every((i) => done[i.key])
  if (todayItemsAll.length > 0 && !todayAllDone) cursor = addDays(today, -1)
  for (let guard = 0; guard < 400; guard++) {
    const items = byDate.get(cursor)
    if (!items || items.length === 0) {
      // 没安排的日子不打断，但也不计分
      cursor = addDays(cursor, -1)
      if (!hasAnyBefore(byDate, cursor)) break
      continue
    }
    if (items.every((i) => done[i.key])) {
      streak++
      cursor = addDays(cursor, -1)
    } else {
      break
    }
  }

  void phases

  return {
    total,
    done: doneCount,
    ratio: total ? doneCount / total : 0,
    todayDone,
    todayTotal: todayItems.length,
    streak,
  }
}

function hasAnyBefore(byDate: Map<string, TaskInstance[]>, date: string): boolean {
  for (const k of byDate.keys()) if (k <= date) return true
  return false
}

export interface PhaseProgress {
  id: string
  title: string
  goal?: string
  start?: string
  end?: string
  total: number
  done: number
  ratio: number
}

export function phaseProgress(
  plan: Plan,
  instances: TaskInstance[],
  done: DoneMap,
): PhaseProgress[] {
  return plan.phases.map((p) => {
    const items = instances.filter((i) => i.task.phase === p.id)
    const d = items.filter((i) => done[i.key]).length
    return {
      id: p.id,
      title: p.title,
      goal: p.goal,
      start: p.start,
      end: p.end,
      total: items.length,
      done: d,
      ratio: items.length ? d / items.length : 0,
    }
  })
}