import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, watch } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { escape, root } from './build.mjs';

function rebuild() {
  // A fresh process picks up template edits instead of reusing cached modules.
  execFileSync(process.execPath, [resolve(root, 'scripts/build.mjs')], {cwd:root, stdio:'inherit'});
}

rebuild();
const output = resolve(root, 'dist');
const port = Number(process.env.PORT || 4173);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4','.xml':'application/xml','.txt':'text/plain; charset=utf-8'};
const server = createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, {'Allow':'GET, HEAD'}).end();
    return;
  }
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/__preview__/responsive') {
    const width = Number(url.searchParams.get('width') || 390);
    const path = url.searchParams.get('path') || '/';
    if (!Number.isInteger(width) || width < 280 || width > 2000 || !/^\/(?!\/)[a-z0-9_/]*$/.test(path)) {
      response.writeHead(400).end('Invalid preview size or path');
      return;
    }
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Responsive preview · ${width}px</title><style>body{margin:0;padding:20px;background:#292929;color:#eee;font:14px system-ui}p{margin:0 0 16px}iframe{display:block;border:1px solid #777;height:2400px;background:#111}</style></head><body><p>Local responsive preview · ${width}px · ${escape(path)}</p><iframe title="Website at ${width} pixels" src="${escape(path)}" width="${width}"></iframe></body></html>`;
    response.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    response.end(request.method === 'HEAD' ? undefined : html);
    return;
  }
  let file;
  let status = 200;
  try {
    const path = decodeURIComponent(url.pathname);
    file = resolve(output, `.${path}`);
    if (file !== output && !file.startsWith(output + sep)) throw new Error('Invalid path');
    if (statSync(file).isDirectory()) file = resolve(file, 'index.html');
    statSync(file);
  } catch {
    status = 404;
    file = resolve(output, '404.html');
  }
  let data;
  try {
    data = readFileSync(file);
  } catch {
    response.writeHead(503, {'Retry-After':'1'}).end('Preview is rebuilding. Refresh in a moment.');
    return;
  }
  const headers = {'Content-Type':types[extname(file)] || 'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if (status === 200 && request.headers.range) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range);
    if (match) {
      const start = Number(match[1]);
      const end = Math.min(match[2] ? Number(match[2]) : data.length - 1, data.length - 1);
      if (start > end || start >= data.length) {
        response.writeHead(416, {'Content-Range':`bytes */${data.length}`}).end();
        return;
      }
      response.writeHead(206, {...headers,'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1});
      response.end(request.method === 'HEAD' ? undefined : data.subarray(start,end+1));
      return;
    }
  }
  response.writeHead(status, {...headers,'Content-Length':data.length});
  response.end(request.method === 'HEAD' ? undefined : data);
});
server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${server.address().port}`));

let pending;
for (const directory of ['content', 'assets', 'scripts']) {
  watch(resolve(root, directory), {recursive:true}, () => {
    clearTimeout(pending);
    pending = setTimeout(() => {try {rebuild();} catch (error) {console.error(error.message);}}, 150);
  });
}
