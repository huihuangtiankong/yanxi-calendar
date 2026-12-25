import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appRoot = path.join(root, 'app');
const port = Number(process.argv[2] || process.env.PORT || 8787);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    let relative = decodeURIComponent(url.pathname);
    if (relative === '/') relative = '/index.html';
    const filePath = path.join(appRoot, relative);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(appRoot) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': mime[path.extname(resolved).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(resolved).pipe(response);
  } catch (error) {
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Server error');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log('研习日历 网页版已启动：');
  console.log(`  本机：   http://localhost:${port}/`);
  const lan = [];
  for (const items of Object.values(os.networkInterfaces())) {
    for (const item of items || []) {
      if (item.family === 'IPv4' && !item.internal) lan.push(item.address);
    }
  }
  if (lan.length) {
    console.log('  同一 Wi-Fi 下的手机/平板可以访问：');
    for (const address of lan) console.log(`           http://${address}:${port}/`);
    console.log('  提示：局域网 HTTP 能打开页面，但安装为 PWA 需要 HTTPS 或 localhost。');
  } else {
    console.log('  未检测到局域网 IPv4 地址。');
  }
  console.log('按 Ctrl+C 结束服务。');
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
