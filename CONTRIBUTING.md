# 参与贡献

先说清楚这个项目的定位：**它刻意做得很小。**
能不加功能就不加，能不加依赖就不加。一个 PR 如果让构建产物大了 200KB，
却没有解决一个真实场景，多半会被拒。

---

## 环境

| 需要 | 版本 |
|---|---|
| Node | ≥ 18（推荐 20） |
| 包管理 | pnpm（仓库里有 `pnpm-lock.yaml`） |

```bash
pnpm install
pnpm run dev        # http://localhost:5188
```

> Windows 上如果 `pnpm install` 卡在软链接，仓库里的 `.npmrc` 已经设了
> `node-linker=hoisted`，一般不会再出问题。

---

## 四条命令必须能过

提交 PR 之前，本地把这四条跑一遍（CI 会跑同样的）：

```bash
pnpm run typecheck      # vue-tsc，必须 0 错误
pnpm run build          # 静态产物
pnpm run build:offline  # 离线单文件，要能双击打开
pnpm run verify         # 计划解析/调度/日历 的断言
```

交互改动的，再跑一次烟测（需要本机有 Chrome）：

```bash
node scripts/serve.cjs dist 4173 &
chrome --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/s2d about:blank &
node scripts/smoke.cjs http://127.0.0.1:4173/ 9222
```

---

## 提交信息

用 Conventional Commits 的前缀，一个提交干一件事：

```
feat: 计划支持按周重复
fix: 离线版在 file:// 下白屏
docs: 补 repeat.days 的说明
refactor: 把 ICS 生成从组件里拆出来
```

**如果你修的是一个不明显、排查花了很多时间的 bug，请在提交信息里写清根因。**
这个仓库里最有价值的提交信息长这样：

> fix(ci): 补 @types/node 并修正 repeat 的收窄，让 verify 在 CI 里真正通过
>
> 本地跑 `tsc | grep` 时退出码来自 grep，掩盖了 tsc 返回 2；
> CI 用 && 串联才暴露。管道会吞掉退出码。

---

## 改计划格式？

`docs/format.md` 是契约。要加字段的话：

1. 新字段必须是**可选**的，老文件不能失效
2. 同步更新 `src/parser/schema.ts` 的 zod 校验和**中文报错文案**
3. 同步更新 `docs/format.md` 和 `examples/demo-plan.md`
4. 在 `scripts/verify.ts` 里加一条断言

破坏性变更请先开 issue 讨论，别直接提 PR。

---

## 加依赖？

先想三秒：**能不能用现有的东西做？**

- 前端目前只有 `vue` / `yaml` / `zod` / `idb-keyval`
- 后端是**零第三方依赖**（只用 `node:http`、`node:crypto`、`node:fs`）

后端那一条是刻意守住的，加依赖的 PR 基本会被拒；前端可以商量，但要说明体积代价。

---

## 关于计划和隐私

- 你的真实计划请放 `plans/`（已被 `.gitignore` 排除），**不要提交**
- 示例、文档、截图一律用 `examples/demo-plan.md`
- `server/data/` 里有账号哈希，永远不进仓库

---

## 提 PR

1. fork → 建分支（`feat/xxx` / `fix/xxx`）
2. 按上面的清单自测
3. 用 PR 模板填：改了什么 / 影响范围 / 自测勾选 / 界面截图
4. 一个 PR 只做一件事，超过 400 行改动建议拆开

谢谢。哪怕只是改个错别字也欢迎。