import { z } from 'zod'

/**
 * 计划文件的校验规则。
 * 设计原则：**除 id / title 外全部可选** —— 写计划的人（或 AI）不该被格式绑架。
 * 最短的合法任务：`- { id: a, title: 读书, date: 2026-12-05 }`
 */

const dateRe = /^\d{4}-\d{2}-\d{2}$/
const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/

const dateStr = z
  .string()
  .regex(dateRe, '日期格式必须是 YYYY-MM-DD，例如 2026-12-05')
const timeStr = z
  .string()
  .regex(timeRe, '时间格式必须是 HH:mm，例如 20:00')

export const resourceSchema = z
  .object({
    kind: z.enum(['bili', 'search', 'link'], {
      errorMap: () => ({ message: "kind 只能是 bili / search / link" }),
    }),
    title: z.string().optional(),
    bvid: z.string().optional(),
    q: z.string().optional(),
    site: z.enum(['bilibili', 'douyin', 'web']).optional(),
    url: z.string().optional(),
    minutes: z.number().optional(),
  })
  .superRefine((r, ctx) => {
    if (r.kind === 'bili' && !r.bvid) {
      ctx.addIssue({ code: 'custom', message: "kind: bili 时必须填 bvid（形如 BV1xx411c7mD）" })
    }
    if (r.kind === 'search' && !r.q) {
      ctx.addIssue({ code: 'custom', message: 'kind: search 时必须填 q（搜索关键词）' })
    }
    if (r.kind === 'link' && !r.url) {
      ctx.addIssue({ code: 'custom', message: 'kind: link 时必须填 url' })
    }
  })

export const phaseSchema = z.object({
  id: z.string().min(1, 'phase.id 不能为空'),
  title: z.string().min(1, 'phase.title 不能为空'),
  start: dateStr.optional(),
  end: dateStr.optional(),
  goal: z.string().optional(),
})

export const repeatSchema = z
  .object({
    from: dateStr,
    to: dateStr,
    days: z.array(z.number().int().min(1).max(7)).optional(),
    at: timeStr.optional(),
  })
  .superRefine((r, ctx) => {
    if (r.to < r.from) {
      ctx.addIssue({ code: 'custom', message: 'repeat.to 不能早于 repeat.from' })
    }
  })

export const taskSchema = z
  .object({
    id: z.string().min(1, 'task.id 不能为空'),
    phase: z.string().optional(),
    title: z.string().min(1, 'task.title 不能为空'),
    date: dateStr.optional(),
    est: z.string().optional(),
    at: timeStr.optional(),
    done_when: z.string().optional(),
    res: z.array(resourceSchema).optional(),
    repeat: repeatSchema.optional(),
  })
  .superRefine((t, ctx) => {
    if (!t.date && !t.repeat) {
      ctx.addIssue({
        code: 'custom',
        message: '每个 task 必须有 date（单次）或 repeat（重复）其中之一',
      })
    }
    if (t.date && t.repeat) {
      ctx.addIssue({ code: 'custom', message: 'date 和 repeat 只能二选一' })
    }
  })

export const planSchema = z.object({
  schema: z.string().default('split2day/v1'),
  title: z.string().min(1, '计划必须有 title'),
  start: dateStr.optional(),
  target: dateStr.optional(),
  capacity: z
    .object({
      weekly_hours: z.number().positive().default(20),
    })
    .default({ weekly_hours: 20 }),
  phases: z.array(phaseSchema).default([]),
  tasks: z.array(taskSchema).min(1, '计划里至少要有一个 task'),
})

export type ParsedPlanInput = z.input<typeof planSchema>