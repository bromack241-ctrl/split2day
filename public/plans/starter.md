---
schema: split2day/v1
title: 我的计划（还没导入）
start: 2027-01-01
capacity:
  weekly_hours: 10

phases:
  - { id: start, title: "开始", goal: "把这里换成你自己的计划" }

tasks:
  - id: welcome
    phase: start
    date: 2027-01-01
    title: 点右上角「导入计划」，把自己的 .md 拖进来
    est: 5m
    at: "20:00"
    done_when: 看到你自己的计划标题，而不是「还没导入」
    res:
      - { kind: search, q: "Markdown frontmatter 语法", site: web }
---

## welcome 怎么换成自己的计划

1. 准备一个 `.md` 计划文件（字段说明见 `docs/format.md`）
2. 点右上角「**导入计划**」
3. 把文件拖进虚线框，或者点「选择文件」
4. 立刻生效，打卡记录保留

最短的一份计划只要 6 行：

```markdown
---
title: 我的计划
tasks:
  - { id: t1, title: 读完第一章, date: 2027-01-05 }
---
```

也可以让 AI 帮你写：把 `docs/format.md` 整段丢给任意大模型，加一句
「按这个格式，给我生成一份 X 个月学 Y 的计划」。生成结果存成 `.md` 拖进来就行。