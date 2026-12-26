import assert from 'node:assert/strict';
import { contratar, documentoValido } from './src/worker.js';

assert(documentoValido('529.982.247-25'));
assert(documentoValido('11.222.333/0001-81'));
for (const ruim of ['52998224724', '11111111111', '11222333000180', '123', '']) assert(!documentoValido(ruim), ruim);

const ok = { nome: 'Empresa Teste', documento: '52998224725', email: 'a@exemplo.com.br', celular: '15999998888', tronco: 'sim', ramais: '3', aceite: 'sim' };
const pedir = (dados, env, cab = {}) => contratar(new Request('https://x.test/api/contratar', { method: 'POST', headers: cab, body: new URLSearchParams(dados) }), env);
const chamadas = [];
const env = { ASAAS_KEY: 'chave-de-teste', ASAAS_URL: 'https://asaas.test/v3', ESPERA: 1, buscar: async (url, o) => {
  chamadas.push([url.replace('https://asaas.test/v3', ''), o.body && JSON.parse(o.body)]);
  if (url.endsWith('/customers')) return Response.json({ id: 'cus_1' });
  if (url.endsWith('/subscriptions')) return Response.json({ id: 'sub_1' });
  return Response.json({ data: [{ invoiceUrl: 'https://asaas.test/i/abc' }] });
} };

let r = await pedir(ok, env);
assert.equal(r.status, 303);
assert.equal(r.headers.get('location'), 'https://asaas.test/i/abc');
assert.equal(chamadas[1][1].value, 149.6); // 59,90 + 3 x 29,90
assert.equal(chamadas[1][1].cycle, 'MONTHLY');

// preço vem do servidor, não do formulário
chamadas.length = 0;
await pedir({ ...ok, total: '1', value: '1', zero800: 'sim' }, env);
assert.equal(chamadas[1][1].value, 448.6);

chamadas.length = 0;
for (const ruim of [{ documento: '1' }, { ramais: '0' }, { ramais: '21' }, { ramais: '2.5' }, { tronco: '' }, { aceite: '' }, { celular: '123' }, { email: 'x' }]) {
  assert.equal((await pedir({ ...ok, ...ruim }, env)).status, 400, JSON.stringify(ruim));
}
assert.equal((await pedir(ok, env, { origin: 'https://outro.test' })).status, 403);
assert.equal((await pedir({ ...ok, site: 'robo' }, env)).status, 400);
assert.equal((await pedir(ok, { ...env, LIMITE: { limit: async () => ({ success: false }) } })).status, 429);
assert.equal(chamadas.length, 0);

r = await pedir(ok, {}); // sem chave: nada é cobrado
assert.match(await r.text(), /Nada foi cobrado/);
r = await pedir(ok, { ...env, buscar: async () => new Response('{}', { status: 401 }) });
assert.equal(r.status, 502);
assert(!(await r.text()).includes('chave-de-teste'));
r = await pedir({ ...ok, nome: '<script>x</script>', documento: '1' }, env);
assert(!(await r.text()).includes('<script>x'));
console.log('Testes da contratação passaram.');
