/** 日期工具：全部按「本地日历日」处理，不做 UTC 转换，避免跨时区把任务挪到前一天 */

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

/** Date → 'YYYY-MM-DD'（本地） */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** 'YYYY-MM-DD' → Date（本地零点） */
export function fromISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function addDays(s: string, n: number): string {
  const d = fromISODate(s)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** ISO 星期：1 = 周一 … 7 = 周日 */
export function isoWeekday(s: string): number {
  const w = fromISODate(s).getDay() // 0 = 周日
  return w === 0 ? 7 : w
}

const WEEKDAY_CN = ['一', '二', '三', '四', '五', '六', '日']

export function weekdayCN(s: string): string {
  return `周${WEEKDAY_CN[isoWeekday(s) - 1]}`
}

/** 这一周的周一 */
export function mondayOf(s: string): string {
  return addDays(s, -(isoWeekday(s) - 1))
}

/** 中文友好日期：12月5日 周六 */
export function prettyDate(s: string): string {
  const d = fromISODate(s)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekdayCN(s)}`
}

/** 两个日期相差天数（b - a） */
export function diffDays(a: string, b: string): number {
  const ms = fromISODate(b).getTime() - fromISODate(a).getTime()
  return Math.round(ms / 86400000)
}

export function eachDate(from: string, to: string): string[] {
  const out: string[] = []
  let cur = from
  let guard = 0
  while (cur <= to && guard++ < 5000) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}