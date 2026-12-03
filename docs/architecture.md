# 架构

## 一句话
**一个纯静态的 Vue 应用负责界面与本地存储；一个可选的零依赖 Node 服务负责账号与跨设备同步；一个 MCP 服务把同样的能力暴露给 AI 助手。**

三者共用同一份「计划文件格式」，所以任何一环都能单独使用。

```
                    ┌──────────────────────────────┐
                    │  计划文件 .md（唯一数据源）    │
                    │  frontmatter: 结构化          │
                    │  正文: 怎么做                 │
                    └──────────────┬───────────────┘
                                   │ parsePlan()
        ┌──────────────────────────┼──────────────────────────┐
        │                          │                          │
┌───────▼────────┐        ┌────────▼────────┐        ┌────────▼────────┐
│  浏览器（SPA）  │        │  Node 后端       │        │  MCP Server     │
│  Vue3 + Vite   │        │  server/index.mjs│        │  mcp/server.mjs │
│                │        │                  │        │                 │
│ 今日清单/时间轴 │◀──api──▶│ 用户名+scrypt    │◀──api──▶│ plan_today      │
│ B 站视频抽屉    │        │ HMAC 会话 cookie │        │ plan_toggle     │
│ .ics 导出      │        │ users.json       │        │ plan_search     │
│                │        │                  │        │ plan_summary    │
│ 存：IndexedDB   │        │ 存：JSON 文件     │        │                 │
│     （AES 加密）│        │ （原子写）        │        │                 │
└────────────────┘        └──────────────────┘        └─────────────────┘
```

## 三种运行模式（启动时探测一次，全程不变）

| 模式 | 触发条件 | 登录 | 数据位置 | 跨设备 |
|---|---|---|---|---|
| **离线单文件** | 页面里有 `__S2D_PLAN_TEXT__` | 无 | 页面自身 + IndexedDB | 靠传文件 |
| **本地锁** | 没有 `/api/health` | 一个密码 | 浏览器 IndexedDB（AES-GCM） | ❌ |
| **账号** | 探测到 `/api/health` | 用户名 + 密码 | 服务器 `server/data/users.json` | ✅ |

探测逻辑在 `src/store/planStore.ts` 的 `bootstrap()`，5 行判断，三种模式互不污染。

## 前端模块

```
src/
├─ parser/      计划文件 → Plan 对象（zod 校验，中文报错定位到字段）
├─ schedule/    任务展开（含 repeat）/ 周容量校验 / 进度与连续天数
├─ store/       planStore（状态机）· vault（加密）· api（可选后端）· doneStore
├─ components/  今日清单 · 任务卡 · 资源抽屉 · 时间轴 · 锁屏 · 导入
└─ utils/       ICS 导出 · B 站链接 · 迷你 Markdown 渲染
```

**关键设计**

- **`schedule/expand.ts`**：把「阶段 + 任务 + 重复规则」展开成 `Map<日期, 任务实例[]>`。重复任务支持 `days: [1..7]` 与 `at`，用于「工作日每天一道算法题」。
- **`schedule/capacity.ts`**：按自然周汇总预计时长，和 `capacity.weekly_hours` 比，超过 115% 就标红。**这是本产品最想解决的真问题：排不下的计划等于没有计划。**
- **`utils/ics.ts`**：手写 iCalendar，含 VTIMEZONE、VALARM（提前 10 分钟）、CRLF 换行、75 字节折行。不引第三方库。
- **`store/vault.ts`**：PBKDF2（310k 次）派生密钥 + AES-GCM 加密计划文本；密码不落地、不存哈希，只用于派生。解锁后把不可导出的 `CryptoKey` 留在内存，改计划时自动重新加密。

## 后端

单文件 `server/index.mjs`，只用 `node:http` / `node:crypto` / `node:fs`：

| 关注点 | 做法 |
|---|---|
| 密码 | `scrypt` + 每用户随机 salt，`timingSafeEqual` 比对 |
| 会话 | HMAC-SHA256 签名的 HttpOnly cookie，7 天过期；密钥首次启动随机生成并存盘 |
| 并发写 | 内存态 + 写临时文件再 `rename`，避免断电写坏 JSON |
| 静态托管 | 带扩展名找不到就 404（不回 index.html），其余 SPA 兜底 |

接口：`/api/health` `/api/register` `/api/login` `/api/logout` `/api/me` `/api/plan`(GET/PUT) `/api/done`(GET/PUT)

## MCP Server

`mcp/server.mjs`，stdio 传输，一行一个 JSON-RPC 消息（MCP 的 stdio 规范，不需要 Content-Length 头）。

工具直接转发到后端 API，所以它天然继承账号隔离 —— 换个 `S2D_USER` 就是另一个人的计划。

## 构建产物

| 命令 | 产物 | 用途 |
|---|---|---|
| `npm run build` | `dist/` | 静态托管 / 被后端托管 |
| `npm run build:offline` | `split2day-offline.html` | 单文件，`file://` 双击即用 |

离线版必须是 **IIFE + 普通 `<script>` 放在 `</body>` 前**：`file://` 的 origin 是 `null`，浏览器会拦掉 ES Module；而普通 script 在 `<head>` 里会早于 `#app` 执行，导致挂载失败。

## 测试策略

| 层 | 工具 | 覆盖 |
|---|---|---|
| 逻辑 | `tsc` + `scripts/verify.ts` | 解析、展开、容量、进度、ICS 共 32 项断言 |
| 交互 | 无头 Chrome + CDP | 渲染、抽屉、勾选、时间轴 13 项 |
| 登录 | `scripts/lock-smoke.cjs` | 首访空白、设密码、错密码、手动锁定 13 项 |
| 账号 | `scripts/server-smoke.cjs` | 注册、登录、退出、重登 11 项 |
| 持久化 | `scripts/offline-persist-test.cjs` | `file://` 下打卡能否持久 |