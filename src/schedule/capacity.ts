import type { Plan, TaskInstance } from '../types/plan'
import { addDays, diffDays, mondayOf } from '../utils/date'

export interface WeekLoad {
  /** 这一周的周一 */
  weekStart: string
  weekEnd: string
  /** 已排分钟数 */
  minutes: number
  hours: number
  capacityHours: number
  /** 负荷比（1 = 刚好排满） */
  ratio: number
  level: 'ok' | 'tight' | 'over'
}

/**
 * 本周容量校验 —— 本产品最该做好的一件小事。
 * 90% 的自学计划死于「排了 8 小时、实际只能做 2 小时」，所以这里主动报警。
 */
export function weekLoad(
  plan: Plan,
  instances: TaskInstance[],
  anyDate: string,
): WeekLoad {
  const weekStart = mondayOf(anyDate)
  const weekEnd = addDays(weekStart, 6)
  const inWeek = instances.filter((i) => i.date >= weekStart && i.date <= weekEnd)
  const minutes = inWeek.reduce((s, i) => s + i.estMin, 0)
  const capacityHours = plan.capacity.weekly_hours || 20
  const hours = minutes / 60
  const ratio = hours / capacityHours

  let level: WeekLoad['level'] = 'ok'
  if (ratio > 1.15) level = 'over'
  else if (ratio > 0.9) level = 'tight'

  return { weekStart, weekEnd, minutes, hours, capacityHours, ratio, level }
}

/** 整份计划的跨度信息 */
export function planSpan(plan: Plan, instances: TaskInstance[]) {
  const dates = instances.map((i) => i.date).sort()
  const start = plan.start ?? dates[0] ?? ''
  const end = plan.target ?? dates[dates.length - 1] ?? ''
  const totalDays = start && end ? diffDays(start, end) + 1 : 0
  return { start, end, totalDays }
}

export function weekIndex(start: string, date: string): number {
  if (!start) return 1
  return Math.floor(diffDays(mondayOf(start), mondayOf(date)) / 7) + 1
}

export function totalWeeks(start: string, end: string): number {
  if (!start || !end) return 1
  return Math.floor(diffDays(mondayOf(start), mondayOf(end)) / 7) + 1
}