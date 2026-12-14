import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const spec = new URL('../docs/openapi.json', import.meta.url);
const ui = new URL('../.swagger/node_modules/swagger-ui-dist/', import.meta.url);
const files = new Map([
  ['/openapi.json', [spec, 'application/json']],
  ['/swagger-ui.css', [new URL('swagger-ui.css',ui), 'text/css']],
  ['/swagger-ui-bundle.js', [new URL('swagger-ui-bundle.js',ui), 'text/javascript']],
]);

export function serveDocs() {
  return createServer(async (req,res) => {
    const path = req.url;
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + req.socket.localPort) {
      res.writeHead(403).end();
      return;
    }
    if (path === '/') {
      const ready = [...files.values()].every(([file]) => existsSync(file));
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Pertô · API</title><style>body{margin:auto;padding:20px;max-width:1080px;font:16px system-ui;color:#202a25}
        h1{color:#b82920}details{border-bottom:1px solid #ddd;padding:14px}summary{cursor:pointer}pre{overflow:auto}</style>
        <h1>Pertô · API</h1><a href="/openapi.json">OpenAPI 3.0.3</a>
        ${ready ? '<link rel="stylesheet" href="/swagger-ui.css"><script src="/swagger-ui-bundle.js"></script>'
          : '<p>Consulta local. Para ativar o Swagger UI, siga a instalação opcional do README.</p>'}
        <main id="api"></main><script src="/viewer.js"></script></html>`);
      return;
    }
    if (path === '/viewer.js') {
      res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});
      res.end(`if (window.SwaggerUIBundle) {
        SwaggerUIBundle({url:'/openapi.json',dom_id:'#api',validatorUrl:null,supportedSubmitMethods:[],deepLinking:true});
      } else {
        fetch('/openapi.json').then(r=>r.json()).then(spec=>{
          for (const [path,ops] of Object.entries(spec.paths)) for (const [method,op] of Object.entries(ops)) {
            const box=document.createElement('details'), title=document.createElement('summary'), content=document.createElement('pre');
            title.textContent=method.toUpperCase()+' '+path+' · '+op.summary;
            content.textContent=JSON.stringify(op,null,2);
            box.append(title,content);
            document.getElementById('api').append(box);
          }
        });
      }`);
      return;
    }
    if (files.has(path)) {
      const [file,type] = files.get(path);
      try {
        const data = await readFile(file);
        res.writeHead(200,{'Content-Type':type});
        res.end(data);
        return;
      } catch { /* Recurso local ausente. */ }
    }
    res.writeHead(404).end();
  });
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  serveDocs().listen(8081,'127.0.0.1',() => console.log('Documentação em http://127.0.0.1:8081'));
}
