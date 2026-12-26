// Roda o painel neste computador, sem Cloudflare: node local.mjs
// Imita o banco D1 com o SQLite que vem no Node.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import worker from './src/worker.js';

export function criarD1(arquivo) {
  const db = new DatabaseSync(arquivo);
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const comando = (sql, args = []) => ({
    bind: (...a) => comando(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => db.prepare(sql).run(...args),
  });
  return { prepare: comando, batch: async (l) => Promise.all(l.map((c) => c.run())) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const porta = Number(process.env.PORT || 8787);
  const env = {
    DB: criarD1(fileURLToPath(new URL('./local.db', import.meta.url))),
    CHAVE_INSTALACAO: process.env.CHAVE_INSTALACAO || randomBytes(8).toString('hex'),
  };
  createServer(async (req, res) => {
    const partes = [];
    for await (const p of req) partes.push(p);
    const pedido = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method, headers: req.headers,
      body: req.method === 'POST' ? Buffer.concat(partes) : undefined,
    });
    try {
      const r = await worker.fetch(pedido, env);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      console.error(e);
      res.writeHead(500).end('Erro interno');
    }
  }).listen(porta, '127.0.0.1', () => {
    console.log(`Painel em http://localhost:${porta}`);
    console.log(`Chave de instalacao (primeiro acesso): ${env.CHAVE_INSTALACAO}`);
  });
}
