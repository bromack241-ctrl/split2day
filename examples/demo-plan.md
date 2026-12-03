---
schema: split2day/v1
title: 示例 · 8 周上手 Python 数据处理
start: 2027-03-01
target: 2027-04-25
capacity:
  weekly_hours: 20

phases:
  - { id: w1, title: "第 1–3 周 · 语法与工具", start: 2027-03-01, end: 2027-03-21, goal: "能独立写 50 行以上的脚本" }
  - { id: w2, title: "第 4–6 周 · 数据与数据库", start: 2027-03-22, end: 2027-04-11, goal: "把一份脏数据洗成能分析的形状" }
  - { id: w3, title: "第 7–8 周 · 做个小作品", start: 2027-04-12, end: 2027-04-25, goal: "交付一个别人能打开看的东西" }
  - { id: daily, title: "每日习惯", start: 2027-03-01, end: 2027-04-25, goal: "不断线" }

tasks:
  # ── 第 1 周：环境
  - { id: d1, phase: w1, title: "装 Python 与编辑器", date: 2027-03-01, est: 2h, at: "20:00", done_when: "终端里 python --version 有输出", res: [{ kind: search, q: "Python 安装 编辑器 新手" }] }
  - { id: d2, phase: w1, title: "变量、列表、字典、判断与循环", date: 2027-03-02, est: 4h, at: "20:00", done_when: "不看资料写出：统计一段文字里每个字出现次数" }
  - { id: d3, phase: w1, title: "函数与参数", date: 2027-03-04, est: 3h, at: "20:00", done_when: "把前一天的脚本拆成 3 个函数" }
  - { id: d4, phase: w1, title: "Git 与第一个仓库", date: 2027-03-06, est: 3h, at: "20:00", done_when: "别人打开链接能看到 README", res: [{ kind: search, q: "Git 入门 提交 分支" }] }

  # ── 第 2 周：文件与网络
  - { id: d5, phase: w1, title: "读写 CSV 与 JSON", date: 2027-03-08, est: 4h, at: "20:00", done_when: "能读一份 CSV 并输出某列的平均值" }
  - { id: d6, phase: w1, title: "异常处理与日志", date: 2027-03-10, est: 3h, at: "20:00", done_when: "程序出错时不崩溃，而是打印出可读的原因" }
  - { id: d7, phase: w1, title: "requests 调一个公开 API", date: 2027-03-12, est: 4h, at: "20:00", done_when: "把接口返回的 JSON 存成 CSV", res: [{ kind: search, q: "requests 库 入门 示例" }] }

  # ── 第 3 周：命令行与虚拟环境
  - { id: d8, phase: w1, title: "常用命令行 20 个", date: 2027-03-15, est: 3h, at: "20:00", done_when: "不用图形界面也能找到文件里的关键字" }
  - { id: d9, phase: w1, title: "pip 与虚拟环境", date: 2027-03-17, est: 2h, at: "20:00", done_when: "在新环境里装好依赖并跑通脚本" }
  - { id: d10, phase: w1, title: "把前两周的代码整理成一个仓库", date: 2027-03-19, est: 4h, at: "20:00", done_when: "README 写清了每个脚本干什么" }

  # ── 第 4 周：pandas
  - { id: d11, phase: w2, title: "pandas：读取与查看", date: 2027-03-22, est: 5h, at: "20:00", done_when: "能说出这份数据有多少行、哪些列有缺失", res: [{ kind: search, q: "pandas 入门 教程 数据清洗" }] }
  - { id: d12, phase: w2, title: "pandas：缺失值与去重", date: 2027-03-24, est: 5h, at: "20:00", done_when: "能解释这一行为什么删、那一列为什么填" }
  - { id: d13, phase: w2, title: "pandas：分组与合并", date: 2027-03-26, est: 6h, at: "20:00", done_when: "两张表按 id 合并后行数不变" }

  # ── 第 5 周：SQL
  - { id: d14, phase: w2, title: "装 MySQL 并建第一张表", date: 2027-03-29, est: 4h, at: "20:00", done_when: "能连上数据库并插入一行数据" }
  - { id: d15, phase: w2, title: "SQL 基础：筛选、排序、分组", date: 2027-03-31, est: 5h, at: "20:00", done_when: "不看资料写出按城市分组算平均值" }
  - { id: d16, phase: w2, title: "SQL 进阶：多表连接", date: 2027-04-02, est: 5h, at: "20:00", done_when: "能解释 inner join 和 left join 的差别" }

  # ── 第 6 周：串起来
  - { id: d17, phase: w2, title: "把清洗好的数据写进数据库", date: 2027-04-05, est: 6h, at: "20:00", done_when: "数据库里的字段类型和注释都对" }
  - { id: d18, phase: w2, title: "写 10 条分析用的 SQL", date: 2027-04-08, est: 6h, at: "20:00", done_when: "每条都有注释说明在算什么" }

  # ── 第 7 周：小作品
  - { id: d19, phase: w3, title: "做一个能点开的看板", date: 2027-04-12, est: 8h, at: "20:00", done_when: "本地打开能看到至少 3 个图", res: [{ kind: search, q: "Streamlit 数据看板 教程" }] }
  - { id: d20, phase: w3, title: "写成文档并配图", date: 2027-04-15, est: 4h, at: "20:00", done_when: "别人照文档能自己跑起来" }

  # ── 第 8 周：收尾
  - { id: d21, phase: w3, title: "录一段 5 分钟讲解", date: 2027-04-19, est: 3h, at: "20:00", done_when: "回看能发现自己哪块讲不清楚" }
  - { id: d22, phase: w3, title: "复盘：哪一步最卡", date: 2027-04-22, est: 2h, at: "20:00", done_when: "写下三条下次要改进的地方" }

  # ── 每日 / 每周
  - id: daily-read
    phase: daily
    title: "读 30 分钟官方文档"
    est: 30m
    done_when: "记下一条今天新学到的东西"
    repeat: { from: 2027-03-01, to: 2027-04-23, days: [1, 2, 3, 4, 5], at: "08:30" }

  - id: weekly-review
    phase: daily
    title: "周日复盘"
    est: 30m
    done_when: "三句话：做成了什么 / 卡在哪 / 下周第一件事"
    repeat: { from: 2027-03-07, to: 2027-04-25, days: [7], at: "20:30" }
---

## d1 装 Python 与编辑器

1. 从 python.org 下载安装包，**安装时勾选 Add to PATH**
2. 安装 VS Code，装 Python 扩展
3. 终端里输入 `python --version`，有版本号就对了

> 遇到 `python 不是内部命令`，八成是没勾 PATH，重装一次即可。

## d13 pandas：分组与合并

1. `df.groupby('城市')['薪资'].agg(['mean', 'count'])`
2. `pd.merge(a, b, on='id', how='left')`
3. 合并后**先看行数**：变多了说明右表有重复，变少了说明键没对齐

## d19 做一个能点开的看板

1. `pip install streamlit`
2. 一个 `app.py`，用 `st.dataframe()` 和 `st.bar_chart()` 就够
3. `streamlit run app.py`

重点不是好看，是**让别人能自己点开看**。