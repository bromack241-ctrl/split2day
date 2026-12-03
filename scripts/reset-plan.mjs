/**
 * 账号维护小工具（本机跑，不暴露成接口）
 *
 *   node scripts/reset-plan.mjs --list
 *   node scripts/reset-plan.mjs --reset zzz lhf     # 把计划重置成起始模板（保留打卡记录）
 *   node scripts/reset-plan.mjs --delete dafeiyu    # 彻底删掉账号
 *
 * 背景：早期版本注册时会把 public/plans/default.md 播种给新账号，
 * 而那个文件里是某个具体计划。已经注册的账号需要手动清一下。
 */
import { readFile, writeFile, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(process.cwd())
const USERS = join(ROOT, 'server', 'data', 'users.json')
const STARTER = join(ROOT, 'public', 'plans', 'starter.md')

const args = process.argv.slice(2)
const mode = args[0]
const names = args.slice(1)

if (!existsSync(USERS)) {
  console.error('找不到 server/data/users.json —— 后端还没跑过？')
  process.exit(1)
}

const users = JSON.parse(await readFile(USERS, 'utf8'))

function pad(s, n) {
  return String(s).padEnd(n)
}

if (mode === '--list' || !mode) {
  const rows = Object.entries(users)
    .map(([k, v]) => ({ name: k, len: (v.plan || '').length, at: v.createdAt }))
    .sort((a, b) => b.len - a.len)
  console.log(`共 ${rows.length} 个账号\n`)
  console.log(pad('账号', 26), pad('计划字节', 10), '创建时间')
  for (const r of rows) {
    console.log(pad(r.name, 26), pad(r.len, 10), r.at?.slice(0, 19) ?? '')
  }
  process.exit(0)
}

if (!names.length) {
  console.error('用法：--reset <用户名...> 或 --delete <用户名...>')
  process.exit(1)
}

for (const n of names) {
  if (!users[n]) {
    console.log(`跳过（不存在）：${n}`)
    continue
  }
  if (mode === '--delete') {
    delete users[n]
    console.log(`已删除账号：${n}`)
  } else if (mode === '--reset') {
    const starter = await readFile(STARTER, 'utf8')
    users[n].plan = starter
    users[n].planName = '起始模板'
    console.log(`已重置计划：${n}（打卡记录保留 ${Object.keys(users[n].done || {}).length} 条）`)
  } else {
    console.error(`未知模式：${mode}`)
    process.exit(1)
  }
}

const tmp = `${USERS}.${process.pid}.tmp`
await writeFile(tmp, JSON.stringify(users, null, 2), 'utf8')
await rename(tmp, USERS)
console.log('\n已写回 users.json')