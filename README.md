# 拆到天 · split2day

> 把一份学习计划**拆到每一天**：打开就是「今天该做什么」，每个任务旁边能直接放 B 站视频，边看边勾。

[![CI](https://github.com/bromack241-ctrl/split2day/actions/workflows/ci.yml/badge.svg)](https://github.com/bromack241-ctrl/split2day/actions/workflows/ci.yml)
[![在线体验](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-GitHub%20Pages-4f9cf9)](https://bromack241-ctrl.github.io/split2day/)
![License](https://img.shields.io/badge/license-MIT-blue)
![Node](https://img.shields.io/badge/node-%E2%89%A518-brightgreen)

> 🌐 不用装任何东西，直接开：**https://bromack241-ctrl.github.io/split2day/**

![今天](docs/images/today.png)

| 手机端底部抽屉 | 锁屏 / 首次设置 | 桌面端右侧抽屉 |
|---|---|---|
| ![手机](docs/images/drawer-mobile.png) | ![锁屏](docs/images/lock.png) | ![抽屉](docs/images/drawer.png) |

---

## 它解决什么问题

写过学习计划的人大概都经历过：

| 失败方式 | 这个项目的做法 |
|---|---|
| 计划写得很漂亮，但从来不打开 | 打开就是「今天」这一天，不用找 |
| 排了 8 小时，实际只能做 2 小时 | **周负荷条**：排超了直接红字告诉你超了百分之多少 |
| 学到一半切出去找视频，然后刷走了 | 视频嵌在**抽屉**里，勾完再关 |
| 不知道「怎样算做完」 | 每个任务都有 `done_when` 完成标准 |
| 打卡软件要注册、要联网、要会员 | 三种模式，纯静态也能用 |

---

## 一个项目，三种形态

| 形态 | 怎么用 | 适合 |
|---|---|---|
| **网页（推荐）** | `npm run dev` → 浏览器 | 日常使用 |
| **离线单文件** | `npm run build:offline` → 一个 300KB 的 `.html` | 断网、拷到手机双击就能用 |
| **MCP Server** | `npm run mcp` → 接进 Antigravity 桌面端 / Claude / Cursor | 让 AI 帮你打卡、查「今天做什么」 |

**登录方式自动切换**：探测到 `/api/health` 就用「用户名 + 密码」（跨设备同步）；没有后端就用「本地密码锁」（AES 加密存在浏览器里，别人打开是空白）。

---

## 计划文件长这样

一个 `.md` 就是一份计划。**frontmatter 给机器读，正文写「具体怎么做」**，两边用同一个 `id` 关联。

```markdown
---
schema: split2day/v1
title: 示例 · 8 周上手 Python 数据处理
start: 2027-03-01
capacity: { weekly_hours: 20 }

phases:
  - { id: w1, title: "第 1–3 周 · 语法与工具", start: 2027-03-01, end: 2027-03-21, goal: 能独立写 50 行以上的脚本 }

tasks:
  - id: d1
    phase: w1
    title: 装 Python 与编辑器
    date: 2027-03-01
    est: 2h
    at: "20:00"
    done_when: 终端里 python --version 有输出
    res: [{ kind: search, q: "Python 安装 编辑器 新手" }]

  - id: daily-read
    title: 读 30 分钟官方文档
    est: 30m
    repeat: { from: 2027-03-01, to: 2027-04-23, days: [1,2,3,4,5], at: "08:30" }
---

## d1 装 Python 与编辑器

1. 从 python.org 下载安装包，**安装时勾选 Add to PATH**
2. 安装 VS Code，装 Python 扩展
3. 终端里输入 `python --version`，有版本号就对了
```

为什么用 Markdown：**能 commit、能 diff、能交给 AI 生成**。把 [`docs/format.md`](docs/format.md) 整段丢给任意大模型，加一句「按这个格式给我生成一份 X 个月学 Y 的计划」，产出就能直接拖进来跑。

完整字段说明见 [docs/format.md](docs/format.md)。

---

## 跑起来

```bash
# 需要 Node 18+
npm install
npm run dev          # http://localhost:5188
```

其他命令：

```bash
npm run build          # 静态产物 → dist/
npm run build:offline  # 离线单文件 → split2day-offline.html
npm run server         # 后端 + 托管 dist/（需先 npm run build；默认只监听 127.0.0.1，局域网访问请设 HOST=0.0.0.0）→ http://127.0.0.1:8787
npm run mcp            # MCP Server（stdio，需先启动后端并设置 S2D_USER / S2D_PASS）
npm run typecheck      # vue-tsc，0 错误
npm run verify         # 解析/调度/日历 32 项断言
```

---

## MCP：接入 Antigravity 桌面端 / Claude / Cursor

`mcp/server.mjs` 通过 `stdio` 暴露 4 个工具，调用本地后端 API（因此使用前请先完成 `npm install` 并保持 `npm run server` 运行）。

### 方式一：写入全局 MCP 配置（Antigravity 桌面端 / IDE / CLI 共享）

将下面片段合并到 `~/.gemini/config/mcp_config.json`（Windows 为 `%USERPROFILE%\.gemini\config\mcp_config.json`；其他客户端写入对应的 `mcpServers` 配置）：

```json
{
  "mcpServers": {
    "split2day": {
      "command": "node",
      "args": ["D:/path/to/split2day/mcp/server.mjs"],
      "env": {
        "S2D_API": "http://127.0.0.1:8787",
        "S2D_USER": "你的用户名",
        "S2D_PASS": "你的密码"
      }
    }
  }
}
```

### 方式二：封装为 Antigravity 桌面端本地插件（推荐，支持一键热开关）

在 Antigravity 桌面端（Antigravity 2.0）中，更推荐将 MCP 配置放到本地插件目录 `~/.gemini/config/plugins/split2day/`（包含 `plugin.json` 与上述 `mcp_config.json`）：

- **按需开关**：不需要打卡时在桌面端 **Skills & Customizations** 一键关闭插件，零常驻 MCP 工具上下文开销；需要时直接打开即生效。
- **凭据提醒**：配置里的 `S2D_PASS` 属于本机私密信息，请勿提交到任何公开仓库。

### 四个工具

| 工具 | 作用 |
|---|---|
| `plan_today` | 查看指定日期（默认今天）的学习任务（含 `repeat` 周期任务展开） |
| `plan_toggle` | 把某条任务标记完成 / 撤销 |
| `plan_search` | 按关键词找任务 |
| `plan_summary` | 总进度、今日完成数、连续打卡天数、本周任务数与预计负荷 |

配上之后可以直接在桌面端对话里说「今天有哪些任务」「把今天的算法题勾掉」「这周进度怎么样」。

---

## 技术栈

| 层 | 选择 | 为什么 |
|---|---|---|
| 构建 | Vite 6 | 静态产物，部署到任何地方 |
| 框架 | Vue 3 + TypeScript | 中文资料最多，自学成本低 |
| 样式 | Tailwind CSS 3 | 不写 CSS 文件，改样式快 |
| 解析 | `yaml` + `zod` | 校验失败能给中文人话报错，定位到字段 |
| 存储 | IndexedDB（`idb-keyval`） | 无后端也不丢数据 |
| 后端 | `node:http` + `node:crypto` | **零第三方依赖**，一个文件 |
| 部署 | GitHub Pages / 任意静态托管 | Pages 版是纯静态（本地锁模式） |

---

## 三个我觉得有意思的取舍

**① 不用 gray-matter，自己切 frontmatter**
它依赖 Node 的 `fs`，浏览器打包会出问题。而切 `---` 只需要 15 行。

**② ICS 手写，不引库**
iCalendar 就那些规则：CRLF、75 字节折行、VTIMEZONE、VALARM。自己写反而能精确控制提醒时间，还少一个依赖。

**③ 密码不是「登录」，是「本地解锁」**
没有后端时，密码只用来 PBKDF2 + AES-GCM 加密本机数据，**不存明文也不存哈希**，忘了就找不回来。这样别人打开你的部署地址，看到的是一个空白的设置页 —— 因为他的浏览器里根本没有你的数据。

> 踩过的坑都记在提交信息里：`file://` 会拦掉 ES Module（离线版必须打成 IIFE）、普通 `<script>` 放在 `<head>` 会早于 `#app` 执行、`replace` 的 `$&` 会把压缩代码里的 `$` 换成匹配文本。

---

## 目录

```
src/          Vue 应用：解析 / 调度 / 状态 / 组件
server/       可选后端：账号、会话、静态托管（单文件）
mcp/          MCP Server：把 API 包成 AI 工具
scripts/      构建与测试脚本（离线打包、CDP 烟测、账号维护）
public/plans/ 只放中性起始模板（公网可见）
plans/        【本机私有】你自己的真实计划，已在 .gitignore 里
docs/         格式说明、架构说明
examples/     可导入的示例计划
```

架构细节、三种模式的判定逻辑、测试策略见 [docs/architecture.md](docs/architecture.md)。

---

## 隐私：你的计划不会进仓库，也不会进公开页面

这个项目对「隐私」的处理是分层的，每一层都有具体机制：

| 场景 | 别人能看到什么 | 机制 |
|---|---|---|
| 别人打开你的部署地址 | **一个空的设置页** | 计划不在任何公开文件里；本地模式下加密存在他自己的浏览器（空的） |
| 别人访问 `/plans/…` | 只有 `starter.md`（一条引导任务） | 真实计划放在 `plans/`，**不参与构建**，静态托管访问不到 |
| 别人 clone 仓库 | 只有示例计划 | `.gitignore` 排除了 `plans/`；`server/data/` 也不进库 |
| 别人拿到你的浏览器数据 | 解不开 | PBKDF2(310k) + AES-GCM，密码不落地 |
| 别人拿到你的服务器文件 | 拿到的是 scrypt 哈希 | 不可逆 |
| 截图 / 文档里的计划 | 一份**合成的演示计划** | `examples/demo-plan.md`，跟真人无关 |

**首次分发时只给模板**：新注册账号拿到的是 `public/plans/starter.md`（标题「我的计划（还没导入）」+ 一条引导任务），绝不会拿到库主自己的计划。

> 这个坑真踩过：早期版本把 `public/plans/default.md` 当初始计划播种给新账号，而那个文件里是库主自己的计划 —— 于是每个注册的人都看到了别人的计划。现在这个文件已经不存在了。

---

## 测试

| 层 | 覆盖 |
|---|---|
| 逻辑断言 | 计划解析 / 任务展开 / 周容量 / 进度 / ICS，共 32 项 |
| 交互烟测 | 无头 Chrome + CDP：渲染、抽屉、勾选、时间轴，13 项 |
| 登录烟测 | 首访空白、设密码、错密码、手动锁定，13 项 |
| 账号烟测 | 注册、登录、退出、重登，11 项 |

CI 会跑类型检查、两种构建、逻辑断言和 MCP 握手。

---

## 参与贡献

想改点东西？先看 [CONTRIBUTING.md](CONTRIBUTING.md) —— 里面写了四条必须跑通的命令、
提交信息规范，以及为什么后端坚持零依赖。

- 发现问题：[开 issue](https://github.com/bromack241-ctrl/split2day/issues/new/choose)（有模板，会提示你别贴真实计划内容）
- 发现安全问题：看 [SECURITY.md](SECURITY.md)，**不要开公开 issue**
- 想加功能：先在 issue 里说清场景，这个项目刻意做得很小

## License

MIT