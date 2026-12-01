import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep, extname } from 'node:path';

// 로컬 서버는 운영 저장소를 건드리지 않는다. .env를 읽지 않고 record/stats 함수를 불러오지 않는다.

const root = fileURLToPath(new URL('../public/', import.meta.url));
const port = Number(process.env.PORT || 4173);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (['/.netlify/functions/record', '/.netlify/functions/stats', '/.netlify/functions/results-backup'].includes(pathname)) {
    response.writeHead(request.method === 'GET' ? 200 : 403, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(request.method === 'GET' ? { enabled: false, local: true } : { ok: false, code: 'local_blocked' }));
    return;
  }
  const path = resolve(root, '.' + (pathname === '/' || /^\/(?:r\/)?[a-z][0-9]{1,4}\/?$/.test(pathname) ? '/index.html' : pathname));
  if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(path);
    response.writeHead(200, { 'Content-Type': `${types[extname(path)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${port}`));
