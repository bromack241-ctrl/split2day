# 计划文件格式 · split2day/v1

一个 `.md` 文件 = 一个计划。**两段：**

```
---                    ← frontmatter 开始
（YAML：结构化的东西，机器读）
---                    ← frontmatter 结束
（Markdown 正文：「具体怎么做」，人读）
```

两边用同一个 `id` 关联：

```markdown
---
tasks:
  - { id: p0-1, title: 装环境, date: 2026-12-03 }
---
## p0-1 装 WSL2 + Python + Git

1. 管理员 PowerShell 执行 `wsl --install`
```

---

## 顶层字段

| 字段 | 必填 | 类型 | 说明 |
|---|---|---|---|
| `title` | ✅ | string | 计划名，显示在页面顶部和日历名 |
| `schema` | | string | 固定 `split2day/v1`，不写也行 |
| `start` | | `YYYY-MM-DD` | 计划开始日 |
| `target` | | `YYYY-MM-DD` | 目标完成日 |
| `capacity.weekly_hours` | | number | 你每周**真实**能投入的小时数，默认 20。**这个数决定负荷条会不会报警，别写假的** |
| `phases[]` | | array | 阶段 |
| `tasks[]` | ✅ | array | 任务，至少一个 |

### phases[]

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | ✅ | 阶段 id，任务的 `phase` 指向它 |
| `title` | ✅ | 阶段名 |
| `start` / `end` | | 起止日期，只用于展示 |
| `goal` | | 阶段目标，当天任务全属于这个阶段时显示在顶部 |

### tasks[]

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | ✅ | 全局唯一，也是正文 `## <id>` 的锚点 |
| `title` | ✅ | 任务名 |
| `date` | 二选一 | 单次任务日期 `YYYY-MM-DD` |
| `repeat` | 二选一 | 重复任务（见下），**与 `date` 不能同时出现** |
| `phase` | | 归属阶段 id |
| `est` | | 预计时长：`2h` / `40m` / `1.5h` / `90`（纯数字按分钟）。不填按 30 分钟算 |
| `at` | | 提醒时间 `HH:mm`，不填默认 `20:00` |
| `done_when` | | **什么算完成**。这是最该写的字段 |
| `res[]` | | 资源（见下） |

> 💡 `done_when` 是防止自欺的关键。写「学完 pandas」没用；写「能 20 分钟回答出这份表里哪个城市岗位最多、平均薪资多少」才有用。

### repeat

| 字段 | 必填 | 说明 |
|---|---|---|
| `from` | ✅ | 起始日期 |
| `to` | ✅ | 结束日期（含） |
| `days` | | `1`=周一 … `7`=周日，如 `[1,2,3,4,5]`。不填 = 每天 |
| `at` | | 提醒时间，覆盖 task 上的 `at` |

```yaml
# 工作日每天早上 6:40 一道算法题
- id: daily-lc
  title: 读 30 分钟官方文档
  est: 40m
  repeat: { from: 2026-12-03, to: 2027-06-30, days: [1,2,3,4,5], at: "06:40" }
```

---

## 资源 res[]

三种类型：

### `kind: bili` —— 嵌在右侧抽屉里播放

```yaml
- { kind: bili, bvid: BV1xx411c7mD, title: WSL2 安装教程, minutes: 32 }
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `bvid` | ✅ | B 站视频号，`BV` 开头共 12 位 |
| `title` | | 显示名 |
| `minutes` | | 时长，仅展示 |

获取方式：打开 B 站视频 → 地址栏 `https://www.bilibili.com/video/BVxxxxxxxxxx` → 复制最后那段。

### `kind: search` —— 生成搜索链接

```yaml
- { kind: search, q: "pandas 数据清洗 实战", site: bilibili }
- { kind: search, q: "LeetCode 双指针", site: douyin }
```

`site` 可选 `bilibili`（默认）/ `douyin` / `web`。

> 抖音没有公开的网页嵌入方案，所以只给搜索链接，不做嵌入也不做抓取。

### `kind: link` —— 任意链接

```yaml
- { kind: link, url: "https://pandas.pydata.org/docs/", title: "pandas 官方文档" }
```

---

## 正文：「具体怎么做」

以 `## <taskId>` 开头的段落会被挂到对应任务上，点「怎么做」展开。

```markdown
## p0-1 装 WSL2 + Python + Git

**为什么第一天就装**：Windows 上装 Python + MySQL 会出各种奇怪问题。

1. 管理员 PowerShell 执行 `wsl --install`，重启
2. Ubuntu 里执行 `sudo apt update && sudo apt install -y python3 python3-pip git`
3. 验证：`python3 --version`

> 从今天起不要再用 CMD 敲代码。
```

支持：`#` 标题、有序/无序列表、`>` 引用、``` 代码块、`行内代码`、**粗体**。

> ⚠️ 标题里 `##` 后面**必须紧跟任务 id**（后面可以跟别的字）。`## p0-1 装环境` ✅ / `## 第一步：装环境` ❌（会挂不上，但不报错）。

---

## 校验与报错

导入时会做完整校验，报错是中文的、指到具体位置：

```
计划格式有问题：
· tasks.3：每个 task 必须有 date（单次）或 repeat（重复）其中之一
· tasks.5.res.0：kind: bili 时必须填 bvid（形如 BV1xx411c7mD）
```

常见问题：

| 报错 | 原因 |
|---|---|
| `没找到 frontmatter` | 文件第一行不是 `---` |
| `YAML 语法错误` | 缩进错、冒号后没空格、字符串里有未转义的 `:` |
| `task id 重复` | 两个任务用了同一个 id |
| `date 和 repeat 只能二选一` | 想每天都做就用 `repeat`，不要同时写 `date` |

---

## 让人（或 AI）帮你写计划

把这一页整段丢给任意大模型，加一句：

> 按这个格式，给我生成一份「X 个月转行做 Y」的计划，`capacity.weekly_hours` 是 N，要把每步的 `done_when` 写成可验证的。

生成结果存成 `.md`，拖进页面即可。

---

## 完整示例

- [examples/00-minimal.md](examples/00-minimal.md) —— 6 行，最小可用
- [examples/01-with-video.md](examples/01-with-video.md) —— 演示三种资源
- [examples/02-one-week.md](examples/02-one-week.md) —— 一周计划，演示 repeat + phase
- [public/plans/default.md](public/plans/default.md) —— 完整实战：52 个任务 / 230 个实例 / 187 天