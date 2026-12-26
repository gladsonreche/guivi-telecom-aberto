// Traz do servidor o que falta no painel. Só acrescenta: nunca apaga nem muda o que já existe.
import * as plataforma from './plataforma.js';

const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Clientes novos entram sem senha ('x:x'): ninguém entra neles até alguém definir uma
export async function sincronizarClientes(env) {
  const chave = plataforma.chaveDe(env);
  if (!chave) return 0;
  const db = env.DB, sql = [];
  // só as revendas que já estão no painel (as da Guivi); as outras ficam de fora
  const { results } = await db.prepare('SELECT plataforma_id FROM usuarios WHERE revenda = 1').all();
  const nossas = new Set(results.map((r) => Number(r.plataforma_id)));
  for (const g of await plataforma.assinantes(env, chave)) {
    if (!nossas.has(g.revenda)) continue;
    for (const c of g.clientes.filter((x) => x.id)) {
      sql.push(db.prepare(`INSERT OR IGNORE INTO usuarios (empresa, usuario, senha, admin, token_agenda, plataforma_id, revenda_id)
        SELECT ?1, ?2, 'x:x', 0, ?3, ?4, (SELECT id FROM usuarios WHERE revenda = 1 AND plataforma_id = ?5)
        WHERE NOT EXISTS (SELECT 1 FROM usuarios WHERE plataforma_id = ?4 AND revenda = 0 AND empresa_id IS NULL)`)
        .bind(c.nome || `Cliente ${c.id}`, `cli${String(c.id).padStart(3, '0')}`, hex(24), c.id, g.revenda));
    }
  }
  if (!sql.length) return 0;
  return (await db.batch(sql)).reduce((n, r) => n + (r.meta?.changes ?? 0), 0);
}

// Ramais de uma empresa para a agenda mestre, já com o acesso de cada um, no máximo uma vez por hora
const visto = new WeakMap();
export async function sincronizarRamais(env, empresaId, valido) {
  const feitos = visto.get(env) ?? new Map();
  visto.set(env, feitos);
  if (Date.now() - (feitos.get(empresaId) ?? 0) < 3600000) return;
  const db = env.DB;
  const e = await db.prepare(`SELECT e.plataforma_id, e.revenda_id, r.plataforma_id AS revenda FROM usuarios e LEFT JOIN usuarios r ON r.id = e.revenda_id
    WHERE e.id = ? AND e.revenda = 0 AND e.empresa_id IS NULL`).bind(empresaId).first();
  const chave = e?.plataforma_id && plataforma.chaveDe(env, e.revenda);
  if (!chave) return;
  feitos.set(empresaId, Date.now());
  try {
    const novos = (await plataforma.ramais(env, chave, e.plataforma_id)).filter((r) => valido(r.nome || r.ramal, r.ramal));
    if (novos.length) await db.batch(novos.map((r) => db.prepare('INSERT INTO contatos (usuario_id, ramal, nome) VALUES (?, ?, ?) ON CONFLICT (usuario_id, ramal) DO NOTHING')
      .bind(empresaId, r.ramal, (r.nome || `Ramal ${r.ramal}`).slice(0, 80))));
    // acesso sem senha guardada ('x:x'): a pessoa entra com o usuário e a senha do ramal, conferidos no servidor
    const acessos = e.revenda_id ? novos.filter((r) => r.login) : [];
    if (acessos.length) await db.batch(acessos.map((r) => db.prepare(`INSERT OR IGNORE INTO usuarios (empresa, usuario, senha, admin, token_agenda, empresa_id, ramal)
      SELECT ?1, ?2, 'x:x', 0, ?3, ?4, ?5 WHERE NOT EXISTS (SELECT 1 FROM usuarios WHERE empresa_id = ?4 AND ramal = ?5)`)
      .bind((r.nome || `Ramal ${r.ramal}`).slice(0, 80), r.login.toLowerCase(), hex(24), empresaId, r.ramal)));
    // acesso criado à mão também segue o servidor: assume o usuário do ramal e a senha guardada sai
    if (acessos.length) await db.batch(acessos.map((r) => db.prepare(`UPDATE OR IGNORE usuarios SET usuario = ?1, senha = 'x:x', falhas = 0, bloqueado_ate = 0
      WHERE empresa_id = ?2 AND ramal = ?3 AND (senha != 'x:x' OR usuario != ?1)`).bind(r.login.toLowerCase(), empresaId, r.ramal)));
  } catch (erro) {
    // a agenda continua com o que já está salvo
    console.log('sincronizar ramais', erro.name, plataforma.semChave(erro.message, chave));
  }
}
