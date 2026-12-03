// tsc 编译出来的 .verify/*.js 是 CommonJS，
// 但仓库根 package.json 里写的是 "type": "module"，会按 ESM 解析直接报错。
// 所以在 .verify/ 里放一个最小的 package.json 把它拉回 CJS。
import { writeFileSync, mkdirSync } from 'node:fs'

mkdirSync('.verify', { recursive: true })
writeFileSync('.verify/package.json', JSON.stringify({ type: 'commonjs' }), 'utf8')
console.log('.verify/package.json 已写入（commonjs）')