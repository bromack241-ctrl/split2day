// 极简静态服务器，仅用于本地验证 dist/ 产物
const http = require('http')
const fs = require('fs')
const path = require('path')

const root = path.resolve(process.argv[2] || 'dist')
const port = Number(process.argv[3] || 4173)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
}

http
  .createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0])
    if (p === '/' || p === '') p = '/index.html'
    const file = path.join(root, p)
    if (!file.startsWith(root)) {
      res.writeHead(403)
      res.end('403')
      return
    }
    fs.readFile(file, (err, buf) => {
      if (err) {
        res.writeHead(404)
        res.end('404')
        return
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
      res.end(buf)
      if (process.env.S2D_LOG) console.log(`${new Date().toISOString()} 200 ${p} (${buf.length}B)`)
    })
  })
  .listen(port, '127.0.0.1', () => console.log(`serving ${root} on http://127.0.0.1:${port}`))