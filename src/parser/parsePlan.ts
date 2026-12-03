import { parse as parseYaml } from 'yaml'
import type { Plan, Task } from '../types/plan'
import { planSchema } from './schema'

export interface ParseOk {
  ok: true
  plan: Plan
}
export interface ParseErr {
  ok: false
  error: string
}
export type ParseResult = ParseOk | ParseErr

/**
 * 把 frontmatter 从 markdown 里切出来。
 * 不引 gray-matter —— 它依赖 node 的 fs，浏览器里打包会出问题，而这件事只要 15 行。
 */
function splitFrontmatter(raw: string): { front: string; body: string } | null {
  const text = raw.replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/)
  let i = 0
  while (i < lines.length && lines[i].trim() === '') i++
  if (lines[i]?.trim() !== '---') return null
  const start = i + 1
  for (let j = start; j < lines.length; j++) {
    if (lines[j].trim() === '---') {
      return {
        front: lines.slice(start, j).join('\n'),
        body: lines.slice(j + 1).join('\n'),
      }
    }
  }
  return null
}

/**
 * 从正文里按 `## <taskId>` 提取「怎么做」。
 * 用 id 做锚点，这样 frontmatter 和正文不会各说各话。
 */
function extractBodies(bodyText: string): Map<string, string> {
  const map = new Map<string, string>()
  const lines = bodyText.split(/\r?\n/)
  let currentId: string | null = null
  let buf: string[] = []

  const flush = () => {
    if (currentId) {
      const text = buf.join('\n').trim()
      if (text) map.set(currentId, text)
    }
  }

  for (const line of lines) {
    // 标题既可以是 `## p0-1`，也可以是 `## p0-1 装 WSL2 + Python + Git`
    const m = /^##\s+([A-Za-z0-9_][A-Za-z0-9_\-.]*)(?:\s+.*)?$/.exec(line)
    if (m) {
      flush()
      currentId = m[1]
      buf = []
    } else if (currentId) {
      buf.push(line)
    }
  }
  flush()
  return map
}

function formatZodIssues(err: unknown): string {
  const anyErr = err as { issues?: Array<{ path: (string | number)[]; message: string }> }
  const issues = anyErr?.issues
  if (!issues?.length) return String(err)
  return issues
    .slice(0, 6)
    .map((it) => {
      const path = it.path.length ? it.path.join('.') : '（根）'
      return `· ${path}：${it.message}`
    })
    .join('\n')
}

export function parsePlan(raw: string): ParseResult {
  if (!raw.trim()) return { ok: false, error: '文件是空的。' }

  const split = splitFrontmatter(raw)
  if (!split) {
    return {
      ok: false,
      error:
        '没找到 frontmatter。计划文件必须以一行 `---` 开头，接 YAML 内容，再用一行 `---` 结束。\n' +
        '可以看 docs/format.md 里的最小示例。',
    }
  }

  let data: unknown
  try {
    data = parseYaml(split.front)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { ok: false, error: `YAML 语法错误：\n${msg}` }
  }

  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'frontmatter 里的内容不是一个对象（key: value 结构）。' }
  }

  let parsed
  try {
    parsed = planSchema.parse(data)
  } catch (e) {
    return { ok: false, error: `计划格式有问题：\n${formatZodIssues(e)}` }
  }

  const bodies = extractBodies(split.body)

  const seen = new Set<string>()
  const tasks: Task[] = parsed.tasks.map((t) => {
    if (seen.has(t.id)) {
      throw new Error(`task id 重复：${t.id}（id 必须唯一，它是正文锚点）`)
    }
    seen.add(t.id)
    return { ...t, body: bodies.get(t.id) }
  })

  const plan: Plan = {
    schema: parsed.schema,
    title: parsed.title,
    start: parsed.start,
    target: parsed.target,
    capacity: parsed.capacity,
    phases: parsed.phases,
    tasks,
  }

  return { ok: true, plan }
}