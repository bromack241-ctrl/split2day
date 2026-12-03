---
schema: split2day/v1
title: 一周的计划（演示阶段与重复任务）
start: 2026-12-07
target: 2026-12-13
capacity: { weekly_hours: 18 }

phases:
  - { id: w1, title: "第 1 周 · 地基", start: 2026-12-07, end: 2026-12-09, goal: "把环境跑通" }
  - { id: w2, title: "第 2 周 · 上手", start: 2026-12-10, end: 2026-12-13, goal: "写出第一个脚本" }

tasks:
  - { id: a1, phase: w1, title: "装 Python + VSCode", date: 2026-12-07, est: 2h, at: "19:30", done_when: "终端里 python --version 有输出", res: [{ kind: search, q: "Python 安装 VSCode 配置 新手" }] }
  - { id: a2, phase: w1, title: "Python 基础语法", date: 2026-12-08, est: 3h, at: "19:30", done_when: "能写出列表、字典、for 循环并打印结果" }
  - { id: a3, phase: w1, title: "写第一个脚本：读文件算平均分", date: 2026-12-09, est: 2.5h, at: "19:30", done_when: "脚本能对任意一份同格式文件跑出结果" }

  - { id: b1, phase: w2, title: "函数与模块", date: 2026-12-10, est: 2h, at: "19:30", done_when: "把 a3 的脚本拆成 3 个函数" }
  - { id: b2, phase: w2, title: "用 Git 把代码传上 GitHub", date: 2026-12-12, est: 2h, at: "14:00", done_when: "仓库有 README，别人能看懂怎么跑" }
  - { id: b3, phase: w2, title: "周复盘", date: 2026-12-13, est: 1h, at: "20:30", done_when: "写下：做成了什么 / 卡在哪 / 下周第一件事" }

  # 工作日每天早上 30 分钟算法题
  - id: lc
    phase: w1
    title: "算法题 1 道"
    est: 30m
    done_when: "限时 20 分钟，想不出就看题解再默写一遍"
    repeat: { from: 2026-12-07, to: 2026-12-11, days: [1, 2, 3, 4, 5], at: "06:40" }
    res: [{ kind: search, q: "LeetCode 简单题 讲解" }]
---