import type { Plan, TaskInstance } from '../types/plan'
import { formatMinutes } from '../schedule/expand'

/**
 * 导出 iCalendar（.ics）—— 这是唯一一条「真的会在手机响」的提醒路径，
 * 而且零成本：导进手机自带日历就行，不需要服务端推送。
 */

const CRLF = '\r\n'

function esc(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

/** RFC 5545 要求每行不超过 75 个八位组，超出折行 */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 73) return line
  const out: string[] = []
  let cur = ''
  let curBytes = 0
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length
    if (curBytes + b > 73) {
      out.push(cur)
      cur = ''
      curBytes = 0
    }
    cur += ch
    curBytes += b
  }
  if (cur) out.push(cur)
  return out.join(`${CRLF} `)
}

function localStamp(date: string, time: string): string {
  const [y, m, d] = date.split('-')
  const [hh, mm] = time.split(':')
  return `${y}${m}${d}T${hh}${mm}00`
}

function utcStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return (
    `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  )
}

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Asia/Shanghai',
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:+0800',
  'TZOFFSETTO:+0800',
  'TZNAME:CST',
  'END:STANDARD',
  'END:VTIMEZONE',
]

export function buildICS(plan: Plan, instances: TaskInstance[], opts?: { limitDays?: number }): string {
  const now = utcStamp()
  const limitDays = opts?.limitDays ?? 400

  // 只导出「还没做完」和「未来」的，避免日历里塞几千条历史
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 7)
  const cutoffISO = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(
    cutoff.getDate(),
  ).padStart(2, '0')}`

  const picked = instances.filter((i) => i.date >= cutoffISO).slice(0, limitDays)

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//split2day//拆到天//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(plan.title)}`,
    'X-WR-TIMEZONE:Asia/Shanghai',
    ...VTIMEZONE,
  ]

  for (const it of picked) {
    const descParts: string[] = []
    if (it.task.done_when) descParts.push(`完成标准：${it.task.done_when}`)
    descParts.push(`预计：${formatMinutes(it.estMin)}`)
    if (it.task.phase) descParts.push(`阶段：${it.task.phase}`)
    if (it.task.res?.length) {
      descParts.push('资源：')
      for (const r of it.task.res) {
        if (r.kind === 'bili' && r.bvid) descParts.push(`https://www.bilibili.com/video/${r.bvid}`)
        else if (r.kind === 'link' && r.url) descParts.push(r.url)
      }
    }
    descParts.push('— 由「拆到天 split2day」导出')

    lines.push(
      'BEGIN:VEVENT',
      `UID:${esc(it.key)}@split2day`,
      `DTSTAMP:${now}`,
      `DTSTART;TZID=Asia/Shanghai:${localStamp(it.date, it.at)}`,
      `DURATION:PT${Math.max(1, Math.round(it.estMin))}M`,
      `SUMMARY:${esc(it.task.title)}`,
      `DESCRIPTION:${esc(descParts.join('\n'))}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(`10 分钟后：${it.task.title}`)}`,
      'END:VALARM',
      'END:VEVENT',
    )
  }

  lines.push('END:VCALENDAR')
  return lines.map((l) => fold(l)).join(CRLF) + CRLF
}

export function downloadICS(plan: Plan, instances: TaskInstance[]): void {
  const ics = buildICS(plan, instances)
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const d = new Date()
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate(),
  ).padStart(2, '0')}`
  a.href = url
  a.download = `split2day-${stamp}.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}