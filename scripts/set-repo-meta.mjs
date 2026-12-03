/**
 * 一次性设置仓库的「About」信息：描述、主页、标签（topics）。
 *
 * 用法（token 只在本机使用，不会上传到任何地方）：
 *   GITHUB_TOKEN=ghp_xxx node scripts/set-repo-meta.mjs
 * 或者：
 *   node scripts/set-repo-meta.mjs ghp_xxx
 *
 * 需要的权限：classic token 勾 repo 即可；fine-grained 勾 "Administration: Read and write"。
 */
const OWNER = 'bromack241-ctrl'
const REPO = 'split2day'

const DESCRIPTION =
  '把学习计划拆到每一天：打开就是「今天该做什么」，任务旁边直接放 B 站视频。' +
  'Vue3+TS 前端 / 零依赖 Node 后端 / MCP Server，三种形态一个仓库。'

const HOMEPAGE = `https://${OWNER}.github.io/${REPO}/`

const TOPICS = [
  'study-planner',
  'vue3',
  'typescript',
  'vite',
  'tailwindcss',
  'markdown',
  'pwa',
  'mcp',
  'bilibili',
  'indexeddb',
  'zero-dependency',
  'github-pages',
]

const token = process.env.GITHUB_TOKEN || process.argv[2] || ''
if (!token) {
  console.error('缺少 token。用法：node scripts/set-repo-meta.mjs ghp_xxx')
  process.exit(1)
}

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'split2day-setup',
  'Content-Type': 'application/json',
}

async function call(method, path, body) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  return { status: res.status, data }
}

async function main() {
  console.log(`目标：${OWNER}/${REPO}\n`)

  // 1) 描述 + 主页
  const patch = await call('PATCH', `/repos/${OWNER}/${REPO}`, {
    description: DESCRIPTION,
    homepage: HOMEPAGE,
  })
  if (patch.status === 200) {
    console.log('✅ 描述已设置')
    console.log('   ' + (patch.data.description || ''))
    console.log('✅ 主页已设置：' + (patch.data.homepage || ''))
  } else {
    console.log(`❌ 设置描述失败（${patch.status}）：`, patch.data?.message || '')
  }

  // 2) 标签
  const topics = await call('PUT', `/repos/${OWNER}/${REPO}/topics`, { names: TOPICS })
  if (topics.status === 200) {
    console.log('✅ 标签已设置：' + (topics.data.names || []).join(', '))
  } else {
    console.log(`❌ 设置标签失败（${topics.status}）：`, topics.data?.message || '')
  }

  // 3) 回读确认
  const check = await call('GET', `/repos/${OWNER}/${REPO}`)
  const t = await call('GET', `/repos/${OWNER}/${REPO}/topics`)
  console.log('\n—— 回读确认 ——')
  console.log('描述:', check.data?.description || '(空)')
  console.log('主页:', check.data?.homepage || '(空)')
  console.log('标签:', (t.data?.names || []).join(', ') || '(空)')
}

main().catch((e) => {
  console.error('出错：', e.message)
  process.exit(1)
})