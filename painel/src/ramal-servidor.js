const SERVIDOR_SIP = 'sip.guivitelecom.com.br';

// Login de ramal conferido no servidor: nenhuma senha é guardada no painel.
import * as plataforma from './plataforma.js';
import { conferirSip } from './sip.js';

const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const simples = (t) => String(t).normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase();

// Os clientes das revendas do painel, começando pelos mais prováveis (quem lista o login ou tem o nome no começo dele)
async function empresas(env, login) {
  const { results } = await env.DB.prepare(`SELECT e.id, e.plataforma_id AS cliente, e.empresa, r.plataforma_id AS revenda
    FROM usuarios e JOIN usuarios r ON r.id = e.revenda_id AND r.revenda = 1
    WHERE e.plataforma_id IS NOT NULL AND e.revenda = 0 AND e.empresa_id IS NULL AND e.admin = 0`).all();
  const geral = plataforma.chaveDe(env);
  const listam = new Set(!geral ? [] : (await plataforma.assinantes(env, geral).catch(() => []))
    .flatMap((g) => g.clientes).filter((c) => c.usuarios.some((u) => u.toLowerCase() === login)).map((c) => c.id));
  const nota = (e) => {
    const inicio = simples(e.empresa.split(/\s+/)[0]);
    return listam.has(e.cliente) ? 2 : inicio.length >= 4 && simples(login).startsWith(inicio) ? 1 : 0;
  };
  return results.sort((a, b) => nota(b) - nota(a));
}

// Procura o ramal cliente por cliente, seis de cada vez. O registro diz onde parou, sem senha.
async function procurar(env, login, senha) {
  const lista = await empresas(env, login);
  let falhas = 0;
  for (let i = 0; i < lista.length; i += 6) {
    const achados = await Promise.all(lista.slice(i, i + 6).map(async (empresa) => {
      const chave = plataforma.chaveDe(env, empresa.revenda);
      if (!chave) return null;
      try {
        const r = await plataforma.conferirRamal(env, chave, empresa.cliente, login, senha);
        return r && { empresa, r };
      } catch (e) {
        falhas++;
        return null;
      }
    }));
    const achado = achados.find(Boolean);
    if (achado) {
      // vale a senha do portal ou a do telefone; a do telefone a API não entrega, então quem confere é o servidor de ramais
      if (achado.r.portal || (senha && await conferirSip(env, SERVIDOR_SIP, achado.r.usuario, senha))) return achado;
      console.log('login no servidor', login, `cliente ${achado.empresa.cliente}: senha recusada`);
      return null;
    }
  }
  console.log('login no servidor', login, `ramal não encontrado em ${lista.length} clientes (${falhas} consultas falharam)`);
  return null;
}

// Devolve a conta do ramal no painel (cria na primeira vez) ou null
export async function entrarPeloServidor(env, login, senha) {
  const db = env.DB;
  try {
    const achado = senha && await procurar(env, login, senha);
    if (achado) {
      const { empresa, r } = achado;
      const jaTem = () => db.prepare('SELECT * FROM usuarios WHERE empresa_id = ? AND ramal = ?').bind(empresa.id, r.ramal).first();
      if (!(await jaTem())) {
        const nome = (r.nome || `Ramal ${r.ramal}`).slice(0, 80);
        await db.batch([
          db.prepare(`INSERT OR IGNORE INTO usuarios (empresa, usuario, senha, admin, token_agenda, empresa_id, ramal) VALUES (?, ?, 'x:x', 0, ?, ?, ?)`)
            .bind(nome, login, hex(24), empresa.id, r.ramal),
          db.prepare('INSERT INTO contatos (usuario_id, ramal, nome) VALUES (?, ?, ?) ON CONFLICT (usuario_id, ramal) DO NOTHING')
            .bind(empresa.id, r.ramal, nome),
        ]);
      }
      return jaTem();
    }
  } catch (e) {
    // sem a mensagem: ela pode trazer o endereço com a chave
    console.log('login no servidor', e.name);
  }
  return null;
}

// Assinante: o usuário tem de ser de um cliente das nossas revendas, e a plataforma confirma a senha.
export async function entrarComoAssinante(env, login, senha) {
  const db = env.DB, chave = plataforma.chaveDe(env);
  if (!chave || !senha) return null;
  try {
    const { results } = await db.prepare('SELECT plataforma_id FROM usuarios WHERE revenda = 1').all();
    const nossas = new Set(results.map((r) => Number(r.plataforma_id)));
    const achados = (await plataforma.assinantes(env, chave)).filter((g) => nossas.has(g.revenda))
      .flatMap((g) => g.clientes).flatMap((c) => c.usuarios.filter((u) => u.toLowerCase() === login).map((usuario) => ({ id: c.id, usuario })));
    if (achados.length !== 1) return null;
    const conta = await db.prepare('SELECT * FROM usuarios WHERE plataforma_id = ? AND revenda = 0 AND admin = 0 AND empresa_id IS NULL')
      .bind(achados[0].id).first();
    return conta && await plataforma.conferirAssinante(env, achados[0].usuario, senha) ? conta : null;
  } catch (e) {
    console.log('assinante', e.name, plataforma.semChave(e.message, chave));
    return null;
  }
}
