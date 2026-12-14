import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { routes } from '../api/app.mjs';
import { serveDocs } from '../scripts/docs.mjs';

const read = file => JSON.parse(readFileSync(new URL('../docs/'+file,import.meta.url),'utf8'));
const spec = read('openapi.json');
const collection = read('Perto.postman_collection.json');
const operations = Object.entries(spec.paths).flatMap(([path,methods]) =>
  Object.entries(methods).map(([method,op])=>[method.toUpperCase()+' '+path,op]));

test('OpenAPI 3.0.3 coincide com as operações, perfis protegidos, parâmetros e referências', () => {
  assert.equal(spec.openapi,'3.0.3');
  assert.equal(spec.components.securitySchemes.session.name,'perto_session');
  const keys = new Map(operations);
  let count = 0;
  for (const [route,methods] of Object.entries(routes)) {
    for (const [method,[roles]] of Object.entries(methods)) {
      const key = method+' /'+route.replace(':id','{id}');
      const op = keys.get(key);
      assert.ok(op,key);
      assert.equal(op.security.length===1 && !!op.security[0].session,roles.length>0,key);
      if (route.includes(':id')) assert.ok(op.parameters.some(p=>p.name==='id' && p.in==='path' && p.required));
      assert.ok(Object.keys(op.responses).some(k=>/^2\d\d$/.test(k)));
      count++;
    }
  }
  assert.equal(count,keys.size);
  assert.equal(new Set(operations.map(([,op])=>op.operationId)).size,count);
  for (const [,path] of JSON.stringify(spec).matchAll(/"\$ref":"#\/([^"]+)"/g))
    assert.ok(path.split('/').reduce((obj,key)=>obj?.[key],spec),path);
});

test('Postman v2.1 cobre todas as rotas com variáveis declaradas e exemplos da OpenAPI', () => {
  assert.ok(collection.info.schema.endsWith('/v2.1.0/collection.json'));
  const variables = new Set(collection.variable.map(v=>v.key));
  for (const [,name] of JSON.stringify(collection).matchAll(/\{\{(\w+)\}\}/g)) assert.ok(variables.has(name));
  const keys = new Map(operations);
  for (const group of collection.item) for (const {request:r} of group.item) {
    const key = r.method+' '+r.url.replace('{{baseUrl}}','').replace(/\{\{\w+\}\}/,'{id}');
    const op=keys.get(key);
    assert.ok(op,key);
    if (r.method!=='GET') assert.ok(r.header.some(h=>h.key==='X-Perto-Request' && h.value==='1'));
    if (op.requestBody) {
      const {schema,example} = op.requestBody.content['application/json'];
      assert.deepEqual(JSON.parse(r.body.raw),example);
      for (const field of schema.required??[]) assert.ok(Object.hasOwn(example,field));
    }
    keys.delete(key);
  }
  assert.equal(keys.size,0);
});

test('documentação de leitura em loopback, sem acesso a outros arquivos', async t => {
  const server=serveDocs().listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  assert.match(await (await fetch(base)).text(),/viewer.js/);
  assert.deepEqual(await (await fetch(base+'/openapi.json')).json(),spec);
  assert.match(await (await fetch(base+'/viewer.js')).text(),/SwaggerUIBundle/);
  assert.equal((await fetch(base+'/package.json')).status,404);
  assert.equal((await fetch(base,{method:'POST'})).status,403);
});
