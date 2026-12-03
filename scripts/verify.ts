/**
 * 计划引擎的逻辑自检。
 *
 * 断言**不绑定某一份具体计划** —— 传哪份 .md 就校验哪份，
 * 只断言「结构必须成立」的东西。这样换计划、拿示例文件跑都不会误报。
 *
 * 用法：node .verify/scripts/verify.js <plan.md>
 */
import { readFileSync } from 'node:fs'
import { parsePlan } from '../src/parser/parsePlan'
import { expandPlan, groupByDate, formatMinutes } from '../src/schedule/expand'
import { weekLoad } from '../src/schedule/capacity'
import { calcProgress, phaseProgress } from '../src/schedule/progress'
import { buildICS } from '../src/utils/ics'
import { addDays, isoWeekday } from '../src/utils/date'

const planPath = process.argv[2] ?? 'examples/demo-plan.md'
const raw = readFileSync(planPath, 'utf8')

let failures = 0
function check(name: string, cond: boolean, detail = '') {
  if (cond) console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures++
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

console.log(`\n== 解析 ${planPath} ==`)
const res = parsePlan(raw)
if (!res.ok) {
  console.log('  FAIL  解析失败：\n' + res.error)
  process.exit(1)
}
const plan = res.plan
check('解析成功', true, `title="${plan.title}"`)
check('有阶段定义', plan.phases.length >= 1, `${plan.phases.length} 个`)
check('有任务', plan.tasks.length >= 5, `${plan.tasks.length} 个`)

const ids = new Set(plan.tasks.map((t) => t.id))
check('task id 唯一', ids.size === plan.tasks.length, `${ids.size}/${plan.tasks.length}`)

const withBody = plan.tasks.filter((t) => t.body).length
check('正文锚点能挂上', withBody >= 1, `${withBody} 个任务带正文`)

const withRes = plan.tasks.filter((t) => (t.res?.length ?? 0) > 0).length
check('有任务绑了资源', withRes >= 1, `${withRes} 个`)

const repeats = plan.tasks.filter((t) => t.repeat).length
check('有重复任务', repeats >= 1, `${repeats} 个`)

console.log('\n== 展开 ==')
const instances = expandPlan(plan)
check('展开出实例', instances.length >= plan.tasks.length, `${instances.length} 个实例`)
const keys = new Set(instances.map((i) => i.key))
check('实例 key 唯一', keys.size === instances.length)

// 展开结果必须按日期严格有序
const sorted = [...instances].sort((a, b) =>
  a.date === b.date ? a.at.localeCompare(b.at) : a.date.localeCompare(b.date),
)
check(
  '实例按日期有序',
  instances.every((v, i) => v.key === sorted[i].key),
)

const byDate = groupByDate(instances)
const dates = [...byDate.keys()].sort()
check('日期是 ISO 格式', /^\d{4}-\d{2}-\d{2}$/.test(dates[0]), dates[0])
check('日期不少于 5 天', dates.length >= 5, `${dates.length} 天有任务`)

const totalMin = instances.reduce((s, i) => s + i.estMin, 0)
check('总时长大于 1 小时', totalMin > 60, `${(totalMin / 60).toFixed(1)} 小时`)
check('每条实例都有预计时长', instances.every((i) => i.estMin > 0))

// 重复任务必须落在自己声明的星期上
for (const task of plan.tasks) {
  const repeat = task.repeat
  if (!repeat) continue
  const own = instances.filter((i) => i.task.id === task.id)
  const allowed = repeat.days?.length ? new Set(repeat.days) : null
  const bad = allowed ? own.filter((i) => !allowed.has(isoWeekday(i.date))) : []
  check(`重复任务 ${task.id} 只落在指定星期`, bad.length === 0, `${own.length} 次`)
}

console.log('\n== 容量校验 ==')
const sampleDate = dates[Math.floor(dates.length / 2)]
const load = weekLoad(plan, instances, sampleDate)
check(
  '能算出某周负荷',
  load.hours >= 0 && Number.isFinite(load.hours),
  `${sampleDate} 当周 ${load.hours.toFixed(1)}h / ${load.capacityHours}h → ${load.level}`,
)
check('负荷等级合法', ['ok', 'tight', 'over'].includes(load.level))
check(
  '负荷比与小时数一致',
  Math.abs(load.ratio - load.hours / load.capacityHours) < 1e-6,
)

console.log('\n== 进度 ==')
const p0 = calcProgress(instances, {}, dates[0])
check('总任务数与实例数一致', p0.total === instances.length)
check('空打卡时完成数为 0', p0.done === 0)
const first = instances[0]
const p1 = calcProgress(instances, { [first.key]: new Date().toISOString() }, dates[0])
check('打一个勾后完成数 = 1', p1.done === 1)

const pp = phaseProgress(plan, instances, {})
check('阶段进度条目与阶段数一致', pp.length === plan.phases.length)
check('阶段进度比例在 0~1 之间', pp.every((x) => x.ratio >= 0 && x.ratio <= 1))

console.log('\n== ICS 导出 ==')
const ics = buildICS(plan, instances)
check('以 BEGIN:VCALENDAR 开头', ics.startsWith('BEGIN:VCALENDAR'))
check('以 END:VCALENDAR 结尾', ics.trimEnd().endsWith('END:VCALENDAR'))
const vevents = (ics.match(/BEGIN:VEVENT/g) ?? []).length
check('生成了日程', vevents > 0, `${vevents} 条`)
check('包含 VALARM 提醒', ics.includes('BEGIN:VALARM'))
check('包含 Asia/Shanghai 时区', ics.includes('TZID=Asia/Shanghai'))
check('使用 CRLF 换行', ics.includes('\r\n'))
const longLines = ics.split('\r\n').filter((l) => new TextEncoder().encode(l).length > 76)
check(
  '没有超过 76 字节的行',
  longLines.length === 0,
  longLines.length ? `最长 ${Math.max(...longLines.map((l) => l.length))}` : '',
)

// 抽一条校验时间与时长是否写进去了
const firstIso = first.date
check('日程里出现了第一个任务', ics.includes(firstIso.replace(/-/g, '')))

console.log('\n== 产物 ==')
console.log(`  任务 ${plan.tasks.length} 个 → 实例 ${instances.length} 个，覆盖 ${dates.length} 天`)
console.log(`  ${dates[0]} → ${dates[dates.length - 1]}，总投入 ${(totalMin / 60).toFixed(0)} 小时`)
console.log(`  日均 ${formatMinutes(Math.round(totalMin / dates.length))}，ICS ${(ics.length / 1024).toFixed(0)} KB`)
console.log(`  明天示例：${addDays(dates[0], 1)}`)

console.log(failures === 0 ? '\n全部通过 ✅\n' : `\n${failures} 项失败 ❌\n`)
process.exit(failures === 0 ? 0 : 1)