// Only issue short-lived grants to the local app.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { homedir } from 'node:os';

try { process.loadEnvFile(homedir() + '/.config/jianshendazi/env'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

const types = { '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary' };
const port = 8766;
createServer(async (req, res) => {
  const end = (status, body = '') => { res.statusCode = status; res.end(body); };
  const host = req.headers.host;
  if (!['127.0.0.1', 'localhost'].some(h => host === h + ':' + port)) return end(403);
  res.setHeader('Cache-Control', 'no-store');
  const path = new URL(req.url, 'http://' + host).pathname;
  if (path === '/api/moss/grant') {
    if (req.method !== 'POST' || req.headers.origin !== 'http://' + host) return end(403);
    if (!process.env.MOSS_API_KEY) return end(503, '尚未设置 MOSS_API_KEY');
    try {
      const response = await fetch('https://api.mosi.cn/v1/realtime/rtc/grants', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + process.env.MOSS_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'moss-live-1.1' }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) return end(response.status, 'MOSS 通话授权失败（' + response.status + '）');
      const grant = await response.json();
      res.setHeader('Content-Type', 'application/json');
      return end(200, JSON.stringify(grant));
    } catch { return end(502, '无法连接 MOSS，请检查网络'); }
  }
  const file = path === '/' ? '/index.html' : path;
  const type = types[extname(file)];
  if (req.method !== 'GET' || !type || !/^\/(index\.html$|js\/|css\/|assets\/|preview\/)/.test(file)) return end(404);
  try {
    const bytes = await readFile(new URL('.' + file, import.meta.url));
    res.setHeader('Content-Type', type);
    end(200, bytes);
  } catch { end(404); }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
