/**
 * 计划的数据模型。
 * 一个 .md 文件 = 一个 Plan。frontmatter 存结构化字段，正文存「具体怎么做」。
 */

export type ResourceKind = 'bili' | 'search' | 'link'
export type SearchSite = 'bilibili' | 'douyin' | 'web'

export interface Resource {
  kind: ResourceKind
  /** 展示用标题；不填则用 bvid / q 兜底 */
  title?: string
  /** kind === 'bili' 时必填，B 站视频号，如 BV1xx411c7mD */
  bvid?: string
  /** kind === 'search' 时的关键词 */
  q?: string
  /** kind === 'search' 时去哪个站搜 */
  site?: SearchSite
  /** kind === 'link' 时的完整 URL */
  url?: string
  /** 视频/阅读时长（分钟），仅展示用 */
  minutes?: number
}

export interface Phase {
  id: string
  title: string
  /** YYYY-MM-DD */
  start?: string
  /** YYYY-MM-DD */
  end?: string
  goal?: string
}

/** 重复任务：用于「每天 1 道算法题」这类 */
export interface Repeat {
  /** YYYY-MM-DD */
  from: string
  /** YYYY-MM-DD */
  to: string
  /** 1 = 周一 … 7 = 周日，不填表示每天 */
  days?: number[]
  /** HH:mm，不填默认 20:00 */
  at?: string
}

export interface Task {
  id: string
  /** 归属阶段 id */
  phase?: string
  title: string
  /** 单次任务日期 YYYY-MM-DD；与 repeat 二选一 */
  date?: string
  /** 时长，如 "2h" / "40m" / "90" */
  est?: string
  /** 提醒时间 HH:mm，不填默认 20:00 */
  at?: string
  /** 什么算完成 —— 这个字段是防止自欺的关键 */
  done_when?: string
  res?: Resource[]
  repeat?: Repeat
  /** 从正文 ## <id> 段落提取出来的「怎么做」 */
  body?: string
}

export interface Plan {
  schema: string
  title: string
  /** YYYY-MM-DD */
  start?: string
  /** YYYY-MM-DD */
  target?: string
  capacity: { weekly_hours: number }
  phases: Phase[]
  tasks: Task[]
}

/** 展开到具体某一天之后的一条待办 */
export interface TaskInstance {
  /** 唯一 key：`<taskId>#<date>` */
  key: string
  task: Task
  /** YYYY-MM-DD */
  date: string
  /** HH:mm */
  at: string
  /** 分钟数 */
  estMin: number
}

export type DoneMap = Record<string, string>