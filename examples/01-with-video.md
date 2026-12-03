---
schema: split2day/v1
title: 三种资源怎么用
start: 2026-12-03
target: 2026-12-09
capacity: { weekly_hours: 12 }

phases:
  - { id: demo, title: 演示阶段, start: 2026-12-03, end: 2026-12-09, goal: 把三种资源各试一次 }

tasks:
  # ① 已经知道要看的视频 —— 填 BV 号，直接嵌在右侧抽屉里播
  - id: d1
    phase: demo
    title: 看一个具体的视频
    date: 2026-12-03
    est: 40m
    at: "20:00"
    done_when: 看完并写下 3 行笔记
    res:
      - { kind: bili, bvid: BV1xx411c7mD, title: "把这里换成真实 BV 号", minutes: 32 }

  # ② 只知道要找什么 —— 生成搜索链接，看到一个好的再绑上来
  - id: d2
    phase: demo
    title: 搜「pandas 数据清洗」
    date: 2026-12-04
    est: 40m
    done_when: 挑出一个愿意看完的视频，把 BV 号绑定上来
    res:
      - { kind: search, q: "pandas 数据清洗 实战", site: bilibili }
      - { kind: search, q: "pandas 数据清洗", site: douyin }

  # ③ 不需要视频的资源 —— 文档、文章、仓库
  - id: d3
    phase: demo
    title: 读官方文档的 Getting Started
    date: 2026-12-05
    est: 30m
    done_when: 能跑通文档里第一个示例
    res:
      - { kind: link, url: "https://pandas.pydata.org/docs/getting_started/index.html", title: "pandas 官方文档" }

  # ④ 每天都要做的 —— repeat
  - id: d4
    phase: demo
    title: 每日 15 分钟
    est: 15m
    done_when: 不跳过
    repeat: { from: 2026-12-03, to: 2026-12-09, at: "22:00" }
---

## d1 看一个具体的视频

**注意**：上面 `bvid` 写的是占位符 `BV1xx411c7mD`，换成你真实看到的 BV 号，
否则播放器会提示「一直没加载出来」。

获取方式：打开 B 站视频 → 地址栏 `https://www.bilibili.com/video/BVxxxxxxxxxx` → 复制最后那段。

也可以先不改文件，直接在页面里点任务 → 抽屉底部「绑定视频」→ 粘贴链接，立刻就能播。

## d2 搜「pandas 数据清洗」

1. 点任务上的资源按钮
2. 抽屉里选「搜索 · …」
3. 点「打开搜索结果」在新标签页挑视频
4. 挑到之后把 BV 号复制回来，粘进「绑定视频」

这一步走通了，你就掌握了整个工具最实用的工作流。

## d3 读官方文档

官方文档永远比二手教程准。养成「先看文档，文档看不懂再搜视频」的顺序，
能在半年内拉开和同学的差距。