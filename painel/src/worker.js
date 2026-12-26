// Painel Guivi Telecom: Cloudflare Worker + banco D1 (binding DB).
import { instalador } from './instalador.js';
import * as plataforma from './plataforma.js';
import { sincronizarClientes, sincronizarRamais } from './sincronizar.js';
import { entrarPeloServidor, entrarComoAssinante } from './ramal-servidor.js';

const HORAS_SESSAO = 8;
const ITERACOES = 100000; // limite do PBKDF2 nos Workers

const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const aleatorio = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const agora = () => Math.floor(Date.now() / 1000);
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function derivar(senha, sal) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: ITERACOES }, chave, 256));
}
async function criarHash(senha) {
  const sal = aleatorio(16);
  return `${sal}:${await derivar(senha, sal)}`;
}
async function conferir(senha, guardado) {
  const [sal, h] = guardado.split(':');
  const t = await derivar(senha, sal);
  let dif = t.length ^ h.length;
  for (let i = 0; i < t.length; i++) dif |= t.charCodeAt(i) ^ h.charCodeAt(i);
  return dif === 0;
}

// Único script do painel: abre o discador com o número digitado
const SCRIPT_DISCAR = `document.getElementById('discar').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = document.getElementById('numero').value.replace(/[^0-9+*#]/g, '');
  if (n) location.href = 'dial:' + n.replace(/#/g, '%23');
});`;

// Logo e ícone vêm do site da Guivi (mesmos arquivos usados lá)
const SITE = 'https://guivitelecom.com.br';
const LOGO = '/img/logo.png';
const ICONE = '/img/icone.png';

const cabecalhos = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; script-src 'self'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'referrer-policy': 'same-origin',
  'x-content-type-options': 'nosniff',
};

function pagina(titulo, corpo, { status = 200, aviso = '', usuario, entrada = false } = {}) {
  return new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)} - Guivi Telecom</title>
<link rel="icon" href="${ICONE}">
<style>
body{font:16px system-ui,sans-serif;margin:0;background:#f4f6f8;color:#17212b}
header{background:#fff;border-bottom:4px solid #f9b859;padding:14px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}
header a{color:#23678c}header img{height:36px;max-width:60vw;object-fit:contain}
body.entrada{min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#0f3550,#23678c 60%,#3b86ad)}
body.entrada main{width:100%;max-width:400px;box-sizing:border-box}
body.entrada section{border:0;border-top:5px solid #f9b859;border-radius:14px;padding:32px 28px;box-shadow:0 18px 50px rgba(0,0,0,.28)}
body.entrada section.aviso{padding:12px 16px;border-top:0}
body.entrada img{display:block;width:100%;max-width:300px;height:auto;margin:0 auto 20px}
body.entrada h2{text-align:center;color:#23678c}
body.entrada form{display:flex;flex-direction:column;gap:14px}
body.entrada label{display:flex;flex-direction:column;gap:5px;font-size:.9rem;color:#4a5a68}
body.entrada input{width:100%;padding:12px}
body.entrada input:focus{outline:3px solid #f9b859;border-color:#23678c}
body.entrada button{padding:13px;font-weight:600;margin-top:4px}
.rodape{text-align:center;color:#dbe8f0;font-size:.85rem}.rodape a{color:#fff}header form{display:inline;margin-left:12px}
main{max-width:960px;margin:0 auto;padding:16px}
section{background:#fff;border:1px solid #dde3ea;border-radius:8px;padding:16px;margin-bottom:16px;overflow-x:auto}
h2{font-size:1.1rem;margin:0 0 12px}
input,textarea{font:inherit;padding:8px;border:1px solid #b8c2cc;border-radius:6px;max-width:100%;box-sizing:border-box}
textarea{width:100%}
button{font:inherit;padding:8px 14px;border:0;border-radius:6px;background:#23678c;color:#fff;cursor:pointer}
button.sec{background:#8a3033}a.botao{display:inline-block;margin-left:8px;padding:4px 10px;border-radius:6px;background:#1f7a4d;color:#fff;text-decoration:none;font-size:.9rem}
table{width:100%;border-collapse:collapse}td form{display:inline}td,th{text-align:left;padding:6px;border-bottom:1px solid #eef1f4}
.linha{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start}.coluna{display:flex;flex-direction:column;gap:8px}.aviso{background:#fff3cd;border-color:#e8d48a}code{word-break:break-all}
</style></head><body${entrada ? ' class="entrada"' : ''}>${entrada ? '' : `<header><img src="${LOGO}" alt="Guivi Telecom">${usuario ? `<span>${esc(usuario.empresa)}
${usuario.admin || usuario.revenda ? ' · <a href="/admin">Clientes</a>' : ''}
<form method="post" action="/sair"><button class="sec">Sair</button></form></span>` : ''}</header>`}
<main>${aviso ? `<section class="aviso" role="alert">${esc(aviso)}</section>` : ''}${corpo}</main></body></html>`,
  { status, headers: cabecalhos });
}

const ir = (url, extra = {}) => new Response(null, { status: 303, headers: { location: url, ...extra } });

const cartao = (titulo, formulario) => `<section><img src="${LOGO}" alt="Guivi Telecom"><h2>${titulo}</h2>${formulario}</section>
<p class="rodape">Telefonia IP em nuvem · <a href="${SITE}">guivitelecom.com.br</a></p>`;

const formLogin = (aviso, status) => pagina('Entrar', cartao('Entrar no painel', `
<form method="post" action="/entrar">
<label>Login do ramal ou e-mail<input name="usuario" required autocomplete="username"></label>
<label>Senha<input name="senha" type="password" required autocomplete="current-password"></label>
<button>Entrar</button></form>`), { aviso, status, entrada: true });

const formPrimeiro = (aviso, status) => pagina('Primeiro acesso', cartao('Criar o administrador', `
<form method="post" action="/primeiro-acesso">
<label>Chave de instalação<input name="chave" type="password" required></label>
<label>Usuário<input name="usuario" required autocomplete="username"></label>
<label>Senha (mínimo 10)<input name="senha" type="password" required minlength="10" autocomplete="new-password"></label>
<button>Criar</button></form>`), { aviso, status, entrada: true });

async function sessao(req, db) {
  const token = /(?:^|;\s*)s=([0-9a-f]{64})/.exec(req.headers.get('cookie') || '')?.[1];
  if (!token) return null;
  return db.prepare(`SELECT u.* FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token = ? AND s.expira > ?`).bind(await sha(token), agora()).first();
}

async function abrirSessao(db, id, url) {
  const token = aleatorio();
  await db.prepare('DELETE FROM sessoes WHERE expira <= ?').bind(agora()).run();
  await db.prepare('INSERT INTO sessoes (token, usuario_id, expira) VALUES (?, ?, ?)')
    .bind(await sha(token), id, agora() + HORAS_SESSAO * 3600).run();
  const seguro = url.protocol === 'https:' ? '; Secure' : '';
  return ir('/', { 'set-cookie': `s=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${HORAS_SESSAO * 3600}${seguro}` });
}

const temUsuarios = async (db) => (await db.prepare('SELECT COUNT(*) AS n FROM usuarios').first()).n > 0;

async function criarUsuario(db, empresa, usuario, senha, admin) {
  await db.prepare('INSERT INTO usuarios (empresa, usuario, senha, admin, token_agenda) VALUES (?, ?, ?, ?, ?)')
    .bind(empresa, usuario, await criarHash(senha), admin, aleatorio(24)).run();
}

// Aceita "nome;ramal;e-mail;telefone;celular" ou colunas copiadas do Excel
function lerLista(texto) {
  const itens = [], erros = [];
  texto.split(/\r?\n/).forEach((linha, i) => {
    if (!linha.trim()) return;
    const [nome = '', ramal = '', email = '', telefone = '', celular = '', setor = ''] = linha.split(/[;\t,]/).map((p) => p.trim());
    if (i === 0 && nome.toLowerCase() === 'nome') return;
    const c = { nome, ramal, email, telefone, celular, setor };
    if (tudoValido(c)) itens.push(c);
    else erros.push(i + 1);
  });
  return { itens, erros };
}
const contatoValido = (nome, ramal) => nome.length > 0 && nome.length <= 80 && /^[0-9A-Za-z_.@*#+-]{1,64}$/.test(ramal);
const emailValido = (e) => e === '' || (e.length <= 120 && /^[^\s@<>"'?&]+@[^\s@<>"'?&]+\.[^\s@<>"'?&]+$/.test(e));
const foneValido = (t) => /^[0-9()+ .-]{0,30}$/.test(t);
const tudoValido = (c) => contatoValido(c.nome, c.ramal) && emailValido(c.email) && foneValido(c.telefone) && foneValido(c.celular) && (c.setor || '').length <= 60;

const CAMPOS = ['nome', 'email', 'telefone', 'celular', 'setor'];

// manterVazios: na importação, coluna em branco não apaga o que já estava salvo
const gravar = (db, id, c, manterVazios = true) => db.prepare(`INSERT INTO contatos (usuario_id, ramal, nome, email, telefone, celular, setor)
  VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (usuario_id, ramal) DO UPDATE SET ${CAMPOS.map((k) => manterVazios
    ? `${k} = CASE WHEN excluded.${k} = '' THEN contatos.${k} ELSE excluded.${k} END`
    : `${k} = excluded.${k}`).join(', ')}`)
  .bind(id, c.ramal, c.nome, c.email, c.telefone, c.celular, c.setor || '');

const contatosDe = async (db, id) => (await db.prepare('SELECT ramal, nome, email, telefone, celular, setor FROM contatos WHERE usuario_id = ?')
  .bind(id).all()).results;

// Usuário de ramal vê a agenda mestre da empresa com as alterações só dele por cima
async function agendaDe(db, u) {
  const proprios = await contatosDe(db, u.id);
  const mapa = new Map();
  if (u.empresa_id) for (const c of await contatosDe(db, u.empresa_id)) mapa.set(c.ramal, { ...c, origem: 'empresa' });
  for (const c of proprios) {
    const m = mapa.get(c.ramal);
    if (!m) mapa.set(c.ramal, { ...c, origem: 'meu' });
    else mapa.set(c.ramal, { ramal: c.ramal, origem: 'alterado', ...Object.fromEntries(CAMPOS.map((k) => [k, c[k] || m[k]])) });
  }
  return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

// Na agenda pessoal só fica guardado o que difere da empresa, para o resto continuar acompanhando a mestre
async function salvarContato(db, alvo, c) {
  if (alvo.empresa_id) {
    const m = await db.prepare('SELECT * FROM contatos WHERE usuario_id = ? AND ramal = ?').bind(alvo.empresa_id, c.ramal).first();
    if (m) {
      for (const k of CAMPOS) if (c[k] === m[k]) c[k] = '';
      if (CAMPOS.every((k) => !c[k])) {
        return db.prepare('DELETE FROM contatos WHERE usuario_id = ? AND ramal = ?').bind(alvo.id, c.ramal).run();
      }
    }
  }
  return gravar(db, alvo.id, c, false).run();
}

// Troca o número de um ramal da empresa: agenda mestre, agendas pessoais e acesso. O endereço do MicroSIP não muda.
const ramalOcupado = async (db, empresa, ramal) => Boolean(
  await db.prepare('SELECT 1 FROM contatos WHERE usuario_id = ? AND ramal = ?').bind(empresa, ramal).first()
  || await db.prepare('SELECT 1 FROM usuarios WHERE empresa_id = ? AND ramal = ?').bind(empresa, ramal).first());
const trocarRamal = (db, empresa, antigo, novo) => db.batch([
  db.prepare('UPDATE OR REPLACE contatos SET ramal = ? WHERE ramal = ? AND (usuario_id = ? OR usuario_id IN (SELECT id FROM usuarios WHERE empresa_id = ?))').bind(novo, antigo, empresa, empresa),
  db.prepare('UPDATE usuarios SET ramal = ? WHERE empresa_id = ? AND ramal = ?').bind(novo, empresa, antigo),
]);

const comSetor = (c) => c.setor ? `${c.nome} - ${c.setor}` : c.nome;
const fone = (t) => t ? `<a href="dial:${esc(t.replace(/[^0-9+]/g, ''))}">${esc(t)}</a>` : '';

async function telaAgenda(db, eu, alvo, url, aviso, status) {
  const busca = (url.searchParams.get('busca') || '').trim().slice(0, 80);
  const todos = await agendaDe(db, alvo);
  const simples = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const results = todos.filter((c) => simples(`${c.nome} ${c.setor} ${c.ramal} ${c.email} ${c.telefone} ${c.celular}`).includes(simples(busca)));
  const q = alvo.id === eu.id ? '' : `?cliente=${alvo.id}`;
  const pessoal = Boolean(alvo.empresa_id);
  const ed = todos.find((c) => c.ramal === url.searchParams.get('editar')) || {};
  const oculto = alvo.id === eu.id ? '' : `<input type="hidden" name="cliente" value="${alvo.id}">`;
  const acao = (c) => {
    const editar = `<a href="/?${alvo.id === eu.id ? '' : `cliente=${alvo.id}&`}editar=${esc(encodeURIComponent(c.ramal))}">Editar</a>`;
    if (c.origem === 'empresa' && pessoal) return editar;
    const rotulo = c.origem === 'alterado' ? 'Voltar ao da empresa' : 'Excluir';
    return `${editar} <form method="post" action="/excluir${q}"><input type="hidden" name="ramal" value="${esc(c.ramal)}"><button class="sec">${rotulo}</button></form>`;
  };
  const usuarios = pessoal || alvo.admin || alvo.revenda ? [] : (await db.prepare('SELECT id, empresa, usuario, email, ramal, celular, senha = \'x:x\' AS servidor FROM usuarios WHERE empresa_id = ? ORDER BY empresa')
    .bind(alvo.id).all()).results;

  // Ramal interno da agenda mestre que ainda não tem acesso aparece sozinho na lista de usuários
  const pendentes = pessoal || alvo.admin || (alvo.plataforma_id && alvo.revenda_id) ? [] : todos.filter((c) => /^[0-9]{2,6}$/.test(c.ramal) && !usuarios.some((u) => u.ramal === c.ramal));

  return pagina('Agenda', `${menu(eu, alvo, '/')}
<section><h2>Fazer uma chamada</h2>
<form id="discar" class="linha">
<input id="numero" type="tel" aria-label="Número" placeholder="Número com DDD ou ramal" required maxlength="30" autocomplete="off">
<button>Ligar</button></form></section>
<script src="/discar.js"></script>
<section><h2>${pessoal ? 'Minha agenda' : `Agenda mestre de ${esc(alvo.empresa)}`} (${todos.length})</h2>
${pessoal ? '<p>Os contatos da empresa já aparecem aqui. O que você incluir ou alterar vale só para você.</p>' : ''}
<form method="post" action="/contato${q}" class="linha">
<span class="coluna"><input name="nome" placeholder="Nome" required maxlength="80" value="${esc(ed.nome)}">
<input name="setor" aria-label="Setor/Departamento" placeholder="Setor/Departamento" maxlength="60" value="${esc(ed.setor)}"></span>
<input name="ramal" placeholder="Ramal ou número" required maxlength="64" value="${esc(ed.ramal)}"${ed.ramal && pessoal ? ' readonly' : ''}>
<input type="hidden" name="original" value="${esc(ed.ramal)}">
<input name="email" type="email" placeholder="E-mail" maxlength="120" value="${esc(ed.email)}">
<input name="telefone" placeholder="Telefone" maxlength="30" value="${esc(ed.telefone)}">
<input name="celular" placeholder="Celular" maxlength="30" value="${esc(ed.celular)}">
<button>Salvar</button></form>
<form method="get" action="/" class="linha" style="margin-top:12px">${oculto}
<input name="busca" type="search" placeholder="Buscar nome, setor/departamento, ramal ou e-mail" value="${esc(busca)}"><button>Buscar</button></form>
<p>Clique no ramal para ligar pelo Guivi Discador.</p>
<p>Para transferir durante uma chamada, clique em <b>Transferir</b> e fale com a pessoa. Se ela atender, desligue para concluir. Se não for atender, clique em <b>Retorno</b>.
<a class="botao" href="guivi-transfer:retorno">Retorno</a></p>
<table><tr><th>Nome</th><th>Ramal</th><th>E-mail</th><th>Telefones</th><th></th></tr>${results.map((c) => `
<tr><td>${esc(comSetor(c))}${/^[0-9]{2,6}$/.test(c.ramal) ? ` <a class="botao" href="guivi-transfer:${c.ramal}">Transferir</a>` : ''}</td><td><a href="dial:${esc(encodeURIComponent(c.ramal))}">${esc(c.ramal)}</a></td>
<td>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</td><td>${fone(c.telefone)} ${fone(c.celular)}</td><td>${acao(c)}</td></tr>`).join('')}
</table></section>
${pessoal || alvo.admin ? '' : `<section><h2>Usuários dos ramais (${usuarios.length} com acesso${pendentes.length ? `, ${pendentes.length} sem acesso` : ''})</h2>
<p>Cada pessoa entra com o login do ramal ou o e-mail, e a senha do ramal. O celular só aparece para a empresa e para a Guivi.</p>
<form method="post" action="/usuario${q}" class="linha">
<span class="coluna"><input name="nome" placeholder="Nome" required maxlength="80">
<input name="setor" aria-label="Setor/Departamento" placeholder="Setor/Departamento" maxlength="60"></span>
<input name="ramal" placeholder="Ramal" required maxlength="64">
<input name="login" placeholder="Login do ramal" required maxlength="60" autocomplete="off">
<input name="email" type="email" placeholder="E-mail" maxlength="120" autocomplete="off">
<input name="celular" type="tel" placeholder="Celular" required maxlength="30" autocomplete="off">
<input name="senha" type="password" placeholder="Senha do ramal" required minlength="6" autocomplete="new-password">
<button>Criar acesso</button></form></section>
${pendentes.map((c) => `<section class="aviso"><h2>Ramal ${esc(c.ramal)} · falta criar o acesso</h2>
<form method="post" action="/usuario${q}" class="linha"><input type="hidden" name="ramal" value="${esc(c.ramal)}">
<span class="coluna"><input name="nome" aria-label="Nome" placeholder="Nome" required maxlength="80" value="${esc(c.nome)}">
<input name="setor" aria-label="Setor/Departamento" placeholder="Setor/Departamento" maxlength="60" value="${esc(c.setor)}"></span>
<input name="email" type="email" aria-label="E-mail" placeholder="E-mail" maxlength="120" value="${esc(c.email)}">
<input name="celular" type="tel" aria-label="Celular" placeholder="Celular" required maxlength="30" value="${esc(c.celular)}">
<input name="login" aria-label="Login do ramal" placeholder="Login do ramal" required maxlength="60" autocomplete="off">
<input name="senha" type="password" aria-label="Senha do ramal" placeholder="Senha do ramal" required minlength="6" autocomplete="new-password">
<button>Criar acesso</button></form></section>`).join('')}
${usuarios.map((u) => ({ ...u, c: u.servidor ? todos.find((c) => c.ramal === u.ramal) : null })).map((u) => `<section><h2>Ramal ${esc(u.ramal)} · login ${esc(u.usuario)}</h2>
${u.servidor ? '<p>✅ Acesso pronto: usuário e senha são os mesmos do ramal.</p>' : ''}
<form method="post" action="/usuario/dados${q}" class="linha"><input type="hidden" name="id" value="${u.id}">
<input name="ramal" aria-label="Ramal" placeholder="Ramal" required maxlength="64" value="${esc(u.ramal)}">
<input name="login" aria-label="Login do ramal" placeholder="Login do ramal" required maxlength="60" autocomplete="off" value="${esc(u.usuario)}"${u.servidor ? ' readonly' : ''}>
<span class="coluna"><input name="nome" aria-label="Nome" placeholder="Nome" required maxlength="80" value="${esc(u.c?.nome ?? u.empresa)}">
<input name="setor" aria-label="Setor/Departamento" placeholder="Setor/Departamento" maxlength="60" value="${esc(todos.find((c) => c.ramal === u.ramal)?.setor)}"></span>
<input name="email" type="email" aria-label="E-mail" placeholder="E-mail" maxlength="120" value="${esc(u.c?.email ?? u.email)}">
<input name="celular" type="tel" aria-label="Celular" placeholder="Celular"${u.servidor ? '' : ' required'} maxlength="30" value="${esc(u.celular)}">
${u.servidor ? '' : '<input name="senha" type="password" placeholder="Nova senha (se mudar)" minlength="6" autocomplete="new-password">'}
<label><input type="checkbox" name="trocou" value="1"> Mudou o funcionário (apaga a agenda pessoal do anterior)</label>
<button>Salvar</button></form>
${u.servidor ? '' : `<form method="post" action="/usuario/excluir${q}" style="margin-top:8px"><input type="hidden" name="id" value="${u.id}"><button class="sec">Remover acesso</button> <small>O computador deste ramal para de atualizar. Para mudar dados, use Salvar.</small></form>`}</section>`).join('')}`}
<section><h2>Colar lista</h2><form method="post" action="/importar${q}">
<textarea name="lista" rows="6" placeholder="nome;ramal;e-mail;telefone;celular;setor/departamento (um por linha; só nome e ramal são obrigatórios)" required></textarea>
<p><button>Importar</button></p></form></section>
<section><h2>Guivi Discador (Windows)</h2>
<p>Baixe, instale e entre com o login e a senha do seu ramal. A agenda já vem junto e se atualiza sozinha.</p>
<p><a class="botao" href="/baixar/GuiviDiscador-Instalar.exe" download>Baixar o discador</a></p></section>`,
  { usuario: eu, aviso, status });
}

// Telas com dados da plataforma: só empresa que tem número de assinante
const TELAS = [['/', 'Agenda'], ['/ramais', 'Ramais'], ['/ligacoes', 'Ligações'], ['/gravacoes', 'Gravações']];
function menu(eu, alvo, atual) {
  if (!alvo.plataforma_id || alvo.empresa_id || alvo.revenda) return '';
  const q = alvo.id === eu.id ? '' : `?cliente=${alvo.id}`;
  return `<section class="linha"><b>${esc(alvo.empresa)}</b>${TELAS.map(([c, n]) => c === atual ? `<span>${n}</span>` : `<a href="${c}${q}">${n}</a>`).join('')}</section>`;
}

const dataValida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); // horário de Brasília
const tempo = (s) => Number.isFinite(Number(s)) && s !== '' && s != null
  ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : esc(s);

async function telaPlataforma(env, db, eu, alvo, url) {
  const caminho = url.pathname;
  const titulo = TELAS.find(([c]) => c === caminho)[1];
  const mostrar = (corpo, extra = {}) => pagina(titulo, menu(eu, alvo, caminho) + corpo, { usuario: eu, ...extra });
  const dono = await db.prepare('SELECT plataforma_id FROM usuarios WHERE id = ?').bind(alvo.revenda_id ?? 0).first();
  const chave = plataforma.chaveDe(env, dono?.plataforma_id);
  if (!chave) return mostrar(`<section class="aviso">A ligação com a plataforma de telefonia ainda não foi configurada.</section>`);

  const de = dataValida(url.searchParams.get('de')) ? url.searchParams.get('de') : hoje();
  const ate = dataValida(url.searchParams.get('ate')) ? url.searchParams.get('ate') : de;
  const n = Math.max(1, Math.min(1000, parseInt(url.searchParams.get('pagina'), 10) || 1));
  const oculto = alvo.id === eu.id ? '' : `<input type="hidden" name="cliente" value="${alvo.id}">`;
  const filtro = `<form method="get" action="${caminho}" class="linha">${oculto}
<label>De <input type="date" name="de" value="${de}"></label><label>até <input type="date" name="ate" value="${ate}"></label><button>Ver</button></form>`;
  const paginas = (total) => total <= 100 ? '' : `<p class="linha">Página ${n} de ${Math.ceil(total / 100)}${[[n - 1, 'Anterior'], [n + 1, 'Próxima']]
    .filter(([p]) => p >= 1 && p <= Math.ceil(total / 100))
    .map(([p, t]) => `<a href="${caminho}?${new URLSearchParams({ ...(oculto ? { cliente: alvo.id } : {}), de, ate, pagina: p })}">${t}</a>`).join('')}</p>`;

  try {
    if (caminho === '/ramais') {
      const lista = await plataforma.ramais(env, chave, alvo.plataforma_id);
      // o nome e o setor vêm da agenda mestre; a plataforma costuma ter só o número
      const { results } = await db.prepare('SELECT ramal, nome, setor FROM contatos WHERE usuario_id = ?').bind(alvo.id).all();
      const agenda = new Map(results.map((c) => [String(c.ramal), comSetor(c)]));
      return mostrar(`<section><h2>Ramais (${lista.length})</h2>
<table><tr><th>Ramal</th><th>Nome</th><th>Login</th><th>Número de saída</th><th>Situação</th></tr>${lista.map((r) => `
<tr><td><a href="dial:${esc(encodeURIComponent(r.ramal))}">${esc(r.ramal)}</a></td><td>${esc(agenda.get(r.ramal) ?? r.nome)}</td><td>${esc(r.login)}</td><td>${esc(r.numero)}</td>
<td>${r.conectado === null ? '—' : r.conectado ? '🟢 Conectado' : '⚪ Desconectado'}</td></tr>`).join('')}</table>
<form method="post" action="/ramais/agenda${alvo.id === eu.id ? '' : `?cliente=${alvo.id}`}"><p><button>Levar os ramais para a agenda</button></p>
<small>Inclui só os ramais que ainda não estão na agenda. O que já existe não muda.</small></form></section>`);
    }
    const gravadas = caminho === '/gravacoes';
    const { total, itens } = await plataforma[gravadas ? 'gravacoes' : 'ligacoes'](env, chave, alvo.plataforma_id, de, ate, (n - 1) * 100);
    const ouvir = (g) => {
      const p = new URLSearchParams({ ...(oculto ? { cliente: alvo.id } : {}), id: g.id, dia: g.data.slice(0, 10) });
      return `<audio controls preload="none" src="/gravacao?${esc(p)}"></audio>`;
    };
    return mostrar(`<section><h2>${titulo} (${total})</h2>${filtro}
<table><tr><th>Data e hora</th><th>Origem</th><th>Destino</th><th>Duração</th><th>${gravadas ? 'Ouvir' : 'Valor'}</th></tr>${itens.map((c) => `
<tr><td>${esc(c.data)}</td><td>${esc(c.origem)}</td><td>${esc(c.destino)} <small>${esc(c.regiao)}</small></td><td>${tempo(c.duracao)}</td>
<td>${gravadas ? ouvir(c) : esc(c.valor)}</td></tr>`).join('')}</table>${itens.length ? '' : '<p>Nada neste período.</p>'}${paginas(total)}</section>`);
  } catch (e) {
    // a mensagem nunca leva o endereço, que contém a chave
    console.log('plataforma', caminho, e.name, plataforma.semChave(e.message, chave));
    return mostrar('<section class="aviso">Não foi possível consultar a plataforma agora. Tente de novo em instantes.</section>', { status: 502 });
  }
}

async function telaAdmin(db, eu, aviso, status) {
  const { results: todos } = await db.prepare(`SELECT id, empresa, usuario, revenda, revenda_id, plataforma_id FROM usuarios
    WHERE admin = 0 AND empresa_id IS NULL ORDER BY empresa COLLATE NOCASE`).all();
  const revendas = eu.admin ? todos.filter((u) => u.revenda) : [eu];
  const clientes = todos.filter((u) => !u.revenda && (eu.admin || u.revenda_id === eu.id));
  const senha = (c) => `<form method="post" action="/admin/senha" class="linha"><input type="hidden" name="id" value="${c.id}">
<input name="senha" type="password" aria-label="Nova senha" required minlength="10" autocomplete="new-password"><button>Trocar</button></form>`;
  const tabela = (lista) => `<table><tr><th>Empresa</th><th>Usuário</th><th>Nova senha</th></tr>${lista.map((c) => `
<tr><td><a href="${c.plataforma_id ? '/ramais' : '/'}?cliente=${c.id}">${esc(c.empresa)}</a></td><td>${esc(c.usuario)}</td><td>${senha(c)}</td></tr>`).join('')}
</table>`;
  const grupos = revendas.map((r) => {
    const lista = clientes.filter((c) => c.revenda_id === r.id);
    return `<section><h2>${esc(r.empresa)} · ${lista.length} clientes</h2>${eu.admin ? `<p>Login desta revenda: <b>${esc(r.usuario)}</b></p>${senha(r)}` : ''}${tabela(lista)}</section>`;
  }).join('');
  const soltos = eu.admin ? clientes.filter((c) => !revendas.some((r) => r.id === c.revenda_id)) : [];
  return pagina('Clientes', `
<section><h2>Novo cliente</h2><form method="post" action="/admin/cliente" class="linha">
<input name="empresa" placeholder="Empresa" required maxlength="80">
<input name="usuario" placeholder="Usuário" required maxlength="40" autocomplete="off">
<input name="senha" type="password" placeholder="Senha (mínimo 10)" required minlength="10" autocomplete="new-password">
<button>Criar</button></form></section>
${eu.admin ? '<section><a href="/admin/servidor">Comparar com os clientes do servidor</a></section>' : ''}
${grupos}${soltos.length ? `<section><h2>Outros clientes (${soltos.length})</h2>${tabela(soltos)}</section>` : ''}`, { usuario: eu, aviso, status });
}

// ADMIN_SERVIDOR = usuário master (vê tudo). REVENDAS_SERVIDOR = "usuario=id da revenda", separados por vírgula.
function contaDoServidor(env, login) {
  if (login && login === env.ADMIN_SERVIDOR?.toLowerCase()) return { nome: env.ADMIN_SERVIDOR, filtro: 'admin = 1', valores: [] };
  for (const par of String(env.REVENDAS_SERVIDOR ?? '').split(',')) {
    const [nome, id] = par.trim().split('=');
    if (nome && login === nome.toLowerCase()) return { nome, filtro: 'revenda = 1 AND admin = 0 AND plataforma_id = ?', valores: [Number(id)] };
  }
  return null;
}

// Login por usuário (ou e-mail do ramal) e senha, com bloqueio de 15 minutos após 5 erros.
// Ramal também entra com o usuário e a senha que tem no servidor.
async function autenticar(env, usuario, senha) {
  const db = env.DB;
  const login = usuario.toLowerCase();
  const u = await db.prepare(`SELECT * FROM usuarios WHERE usuario = ? COLLATE NOCASE OR (empresa_id IS NOT NULL AND email = ?)
    ORDER BY usuario = ? COLLATE NOCASE DESC LIMIT 1`).bind(login, login, login).first();
  const conta = u ?? await db.prepare('SELECT falhas, bloqueado_ate FROM tentativas WHERE login = ?').bind(login).first();
  if (!login || conta?.bloqueado_ate > agora()) return null;
  let certo = u && await conferir(senha, u.senha) ? u : null;
  // usuários do servidor com conta própria no painel (administrador ou revenda); o servidor confere a senha
  const doServidor = contaDoServidor(env, login);
  if (doServidor && !certo && senha && await plataforma.conferirAssinante(env, doServidor.nome, senha).catch(() => false))
    certo = await db.prepare(`SELECT * FROM usuarios WHERE ${doServidor.filtro} ORDER BY id LIMIT 1`).bind(...doServidor.valores).first();
  // primeiro o assinante (uma consulta só); depois a busca pelos ramais
  if (!certo && !doServidor && !u?.admin && !u?.revenda) certo = await entrarComoAssinante(env, login, senha);
  // conta de empresa, revenda ou administrador nunca é conferida no servidor
  if (!certo && !doServidor && (!u || u.empresa_id)) certo = await entrarPeloServidor(env, u ? u.usuario.toLowerCase() : login, senha);
  if (certo) {
    await db.prepare('UPDATE usuarios SET falhas = 0 WHERE id = ?').bind(certo.id).run();
    return certo;
  }
  const falhas = (conta?.falhas ?? 0) + 1;
  const valores = [falhas >= 5 ? 0 : falhas, falhas >= 5 ? agora() + 900 : 0];
  await (u ? db.prepare('UPDATE usuarios SET falhas = ?, bloqueado_ate = ? WHERE id = ?').bind(...valores, u.id)
    : db.prepare('INSERT OR REPLACE INTO tentativas (falhas, bloqueado_ate, login) VALUES (?, ?, ?)').bind(...valores, login)).run();
  return null;
}

const SERVIDOR_SIP = 'sip.guivitelecom.com.br';

// Login como está na central (o painel guarda em minúsculas, e a central pode diferenciar)
async function loginNaCentral(env, db, u) {
  const empresa = await db.prepare('SELECT plataforma_id, revenda_id FROM usuarios WHERE id = ?').bind(u.empresa_id).first();
  if (!empresa?.plataforma_id) return null;
  const dono = await db.prepare('SELECT plataforma_id FROM usuarios WHERE id = ?').bind(empresa.revenda_id ?? 0).first();
  const chave = plataforma.chaveDe(env, dono?.plataforma_id);
  if (!chave) return null;
  try {
    const lista = await plataforma.ramais(env, chave, empresa.plataforma_id);
    return lista.find((r) => String(r.ramal) === u.ramal && String(r.login).toLowerCase() === u.usuario.toLowerCase())?.login ?? null;
  } catch (e) {
    console.log('plataforma /discador', e.name, plataforma.semChave(e.message, chave));
    return null;
  }
}

async function entrarDiscador(req, env, url) {
  const texto = (corpo, status = 200) => new Response(corpo, { status, headers: {
    'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  const f = await req.formData().catch(() => null);
  const digitado = String(f?.get('usuario') ?? '').trim();
  const u = await autenticar(env, digitado, String(f?.get('senha') ?? '').trim());
  if (!u) return texto('erro=senha', 401);
  if (!u.empresa_id) return texto('erro=ramal', 403);
  const login = await loginNaCentral(env, env.DB, u)
    ?? (digitado.toLowerCase() === u.usuario.toLowerCase() ? digitado : u.usuario);
  const linhas = { ramal: u.ramal, usuario: login, nome: u.empresa, servidor: SERVIDOR_SIP, agenda: `${url.origin}/agenda/${u.token_agenda}.json` };
  return texto(Object.entries(linhas).map(([k, v]) => `${k}=${String(v).replace(/[\r\n]+/g, ' ')}`).join('\n'));
}

// Teste só de leitura: o que o servidor devolve, comparado com o que o painel já tem
// Teste de criação de ramal pela API, só no cliente reservado para isso
async function telaTesteRamal(env, db, eu, corpo, resultado, status) {
  const mostrar = (html, s) => pagina('Teste de ramal', `<section><h2>Teste de ramal pela API</h2>${html}<p><a href="/admin">Voltar</a></p></section>`, { usuario: eu, status: s ?? status });
  const chave = plataforma.chaveDe(env);
  if (!chave) return mostrar('<p>A chave geral da plataforma não está configurada.</p>');
  const id = plataforma.CLIENTE_DE_TESTE;
  try {
    const cliente = (await plataforma.assinantes(env, chave)).flatMap((g) => g.clientes).find((c) => c.id === id);
    if (!cliente || !/teste/i.test(cliente.nome)) return mostrar(`<p>O cliente ${id} não existe ou não tem "TESTE" no nome. Nada é enviado.</p>`, 409);
    if (corpo !== undefined && !resultado) {
      let dados;
      try { dados = JSON.parse(corpo); } catch { dados = null; }
      if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return telaTesteRamal(env, db, eu, undefined, { resposta: 'O texto não é um JSON válido. Nada foi enviado.' }, 400);
      return telaTesteRamal(env, db, eu, undefined, await plataforma.gravarRamalDeTeste(env, chave, dados), 200);
    }
    // nomes dos campos que a plataforma devolve num ramal (sem os valores)
    const campos = await plataforma.camposDeRamal(env, chave, id).catch(() => []);
    return mostrar(`<p>Cliente <b>${id} · ${esc(cliente.nome)}</b>. O envio grava no servidor, só neste cliente.</p>
<form method="post" action="/admin/teste-ramal"><p><textarea name="dados" rows="8" style="width:100%;font-family:monospace">{}</textarea></p><button>Enviar ao servidor</button></form>
${resultado ? `<h3>Resposta ${esc(resultado.status ?? '')}</h3><pre style="white-space:pre-wrap">${esc(resultado.resposta.slice(0, 3000))}</pre>` : ''}
<h3>Campos de um ramal</h3><p>${esc(campos.join(', ') || 'este cliente ainda não tem ramal')}</p>`);
  } catch (e) {
    const motivo = plataforma.semChave(e.message, chave);
    console.log('plataforma /admin/teste-ramal', e.name, motivo);
    return mostrar(`<p>O servidor não respondeu: ${esc(motivo)}</p>`, 502);
  }
}

async function telaServidor(env, db, eu) {
  const mostrar = (corpo, status) => pagina('Servidor', `<section><h2>Clientes no servidor</h2>${corpo}<p><a href="/admin">Voltar</a></p></section>`, { usuario: eu, status });
  const chave = plataforma.chaveDe(env);
  if (!chave) return mostrar('<p>A chave geral da plataforma não está configurada.</p>');
  try {
    const { results } = await db.prepare('SELECT plataforma_id, revenda FROM usuarios WHERE plataforma_id IS NOT NULL').all();
    const nossas = new Set(results.filter((r) => r.revenda).map((r) => Number(r.plataforma_id)));
    const grupos = (await plataforma.assinantes(env, chave)).filter((g) => nossas.has(g.revenda));
    const jaTem = new Set(results.filter((r) => !r.revenda).map((r) => Number(r.plataforma_id)));
    const todos = grupos.flatMap((g) => g.clientes);
    return mostrar(`<p>O servidor devolveu <b>${todos.length}</b> clientes em <b>${grupos.length}</b> revendas. Ainda não estão no painel: <b>${todos.filter((c) => !jaTem.has(c.id)).length}</b>. Esta tela só consulta.</p>
<form method="post" action="/admin/servidor"><p><button>Trazer agora os que faltam</button></p><small>Só acrescenta. Os clientes que já existem não mudam. Isso também acontece sozinho a cada hora.</small></form>
<table><tr><th>Revenda</th><th>Número</th><th>Clientes</th><th>Fora do painel</th></tr>${grupos.map((g) => `
<tr><td>${esc(g.nome)}</td><td>${g.revenda}</td><td>${g.clientes.length}</td><td>${g.clientes.filter((c) => !jaTem.has(c.id)).length}</td></tr>`).join('')}</table>`);
  } catch (e) {
    const motivo = plataforma.semChave(e.message, chave);
    console.log('plataforma /admin/servidor', e.name, motivo);
    return mostrar(`<p>O servidor não entregou a lista: ${esc(motivo)}</p>`, 502);
  }
}

async function tratar(req, env) {
  const db = env.DB;
  const url = new URL(req.url);
  const caminho = url.pathname;
  const post = req.method === 'POST';

  const agenda = /^\/agenda\/([0-9a-f]{48})\.json$/.exec(caminho);
  if (agenda && !post) {
    const dono = await db.prepare('SELECT id, empresa_id FROM usuarios WHERE token_agenda = ?').bind(agenda[1]).first();
    if (!dono) return new Response('Não encontrado', { status: 404 });
    await sincronizarRamais(env, dono.empresa_id ?? dono.id, contatoValido);
    const items = (await agendaDe(db, dono)).map((c) => ({ number: c.ramal, name: comSetor(c), firstname: comSetor(c), email: c.email, phone: c.telefone, mobile: c.celular }));
    return Response.json({ refresh: 600, items }, { headers: { 'cache-control': 'no-store' } });
  }

  if (caminho === '/discar.js' && !post) {
    return new Response(SCRIPT_DISCAR, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'x-content-type-options': 'nosniff' } });
  }

  // O discador não é um navegador (não manda Origin) e não usa sessão: confere a senha e devolve a configuração
  if (caminho === '/discador/entrar' && post) return entrarDiscador(req, env, url);

  // Recusa envio de formulário vindo de outro site
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem recusada', { status: 403 });
  const f = post ? await req.formData() : null;
  const campo = (n) => String(f?.get(n) ?? '').trim();

  if (caminho === '/primeiro-acesso') {
    if (await temUsuarios(db)) return ir('/');
    if (!post) return formPrimeiro();
    if (!env.CHAVE_INSTALACAO || campo('chave') !== env.CHAVE_INSTALACAO) return formPrimeiro('Chave incorreta.', 403);
    if (!campo('usuario') || campo('senha').length < 10) return formPrimeiro('A senha precisa de 10 caracteres.', 400);
    await criarUsuario(db, 'Guivi Telecom', campo('usuario').toLowerCase(), campo('senha'), 1);
    return ir('/');
  }

  if (caminho === '/entrar' && post) {
    const u = await autenticar(env, campo('usuario'), campo('senha'));
    if (!u) return formLogin('Usuário ou senha incorretos, ou acesso bloqueado por 15 minutos após várias tentativas.', 401);
    return abrirSessao(db, u.id, url);
  }

  const eu = await sessao(req, db);
  if (!eu) {
    if (!(await temUsuarios(db))) return ir('/primeiro-acesso');
    return caminho === '/' ? formLogin() : ir('/');
  }

  if (caminho === '/sair' && post) {
    await db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').bind(eu.id).run();
    return ir('/', { 'set-cookie': 's=; Path=/; Max-Age=0' });
  }

  if (caminho.startsWith('/admin')) {
    if (!eu.admin && !eu.revenda) return new Response('Acesso negado', { status: 403 });
    if (caminho === '/admin' && !post) return telaAdmin(db, eu);
    if (caminho === '/admin/teste-ramal') {
      if (!eu.admin) return new Response('Acesso negado', { status: 403 });
      return telaTesteRamal(env, db, eu, post ? campo('dados') : undefined);
    }
    if (caminho === '/admin/servidor' && !post) return eu.admin ? telaServidor(env, db, eu) : new Response('Acesso negado', { status: 403 });
    if (caminho === '/admin/servidor' && post) {
      if (!eu.admin) return new Response('Acesso negado', { status: 403 });
      try {
        await sincronizarClientes(env);
      } catch (e) {
        const chave = plataforma.chaveDe(env);
        console.log('sincronizar clientes', e.name, chave ? plataforma.semChave(e.message, chave) : '');
        return telaAdmin(db, eu, 'Não foi possível consultar o servidor agora. Tente de novo.', 502);
      }
      return ir('/admin');
    }
    if (caminho === '/admin/cliente' && post) {
      const usuario = campo('usuario');
      if (!campo('empresa') || !usuario || campo('senha').length < 10) return telaAdmin(db, eu, 'Preencha tudo; a senha precisa de 10 caracteres.', 400);
      if (await db.prepare('SELECT 1 FROM usuarios WHERE usuario = ? COLLATE NOCASE').bind(usuario).first()) return telaAdmin(db, eu, 'Esse usuário já existe.', 400);
      await criarUsuario(db, campo('empresa'), usuario, campo('senha'), 0);
      if (eu.revenda) await db.prepare('UPDATE usuarios SET revenda_id = ? WHERE usuario = ?').bind(eu.id, usuario).run();
      return ir('/admin');
    }
    if (caminho === '/admin/senha' && post) {
      if (campo('senha').length < 10) return telaAdmin(db, eu, 'A senha precisa de 10 caracteres.', 400);
      // a revenda só troca a senha dos próprios clientes
      if (eu.revenda && !(await db.prepare('SELECT 1 FROM usuarios WHERE id = ? AND revenda_id = ? AND admin = 0 AND revenda = 0').bind(campo('id'), eu.id).first()))
        return new Response('Acesso negado', { status: 403 });
      await db.prepare('UPDATE usuarios SET senha = ?, falhas = 0, bloqueado_ate = 0 WHERE id = ? AND admin = 0')
        .bind(await criarHash(campo('senha')), campo('id')).run();
      await db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND usuario_id != ?').bind(campo('id'), eu.id).run();
      return telaAdmin(db, eu, 'Senha trocada.');
    }
  }

  // Cada um só enxerga a própria empresa; ?cliente= vale para o administrador e para a revenda dona
  let alvo = eu;
  const pedido = url.searchParams.get('cliente');
  if (pedido && eu.admin) alvo = await db.prepare('SELECT * FROM usuarios WHERE id = ? AND empresa_id IS NULL').bind(pedido).first();
  if (pedido && eu.revenda) alvo = await db.prepare('SELECT * FROM usuarios WHERE id = ? AND revenda_id = ? AND empresa_id IS NULL AND revenda = 0').bind(pedido, eu.id).first();
  if (!alvo) return new Response('Não encontrado', { status: 404 });
  if (alvo.revenda && eu.revenda) return caminho === '/' && !post ? ir('/admin') : new Response('Não encontrado', { status: 404 });
  const volta = alvo.id === eu.id ? '/' : `/?cliente=${alvo.id}`;

  if (caminho === '/' && !post) {
    if (eu.admin && !pedido) return ir('/admin');
    await sincronizarRamais(env, alvo.empresa_id ?? alvo.id, contatoValido);
    return telaAgenda(db, eu, alvo, url);
  }
  // Dados da plataforma: empresa, sua revenda e o administrador (usuário de ramal não)
  const comPlataforma = alvo.plataforma_id && !alvo.empresa_id && !eu.empresa_id;
  if (!post && ['/ramais', '/ligacoes', '/gravacoes'].includes(caminho)) {
    if (!comPlataforma) return new Response('Não encontrado', { status: 404 });
    return telaPlataforma(env, db, eu, alvo, url);
  }
  if ((!post && caminho === '/gravacao') || (post && caminho === '/ramais/agenda')) {
    if (!comPlataforma) return new Response('Não encontrado', { status: 404 });
    const dono = await db.prepare('SELECT plataforma_id FROM usuarios WHERE id = ?').bind(alvo.revenda_id ?? 0).first();
    const chave = plataforma.chaveDe(env, dono?.plataforma_id);
    if (!chave) return new Response('Não encontrado', { status: 404 });
    try {
      if (post) {
        const novos = (await plataforma.ramais(env, chave, alvo.plataforma_id)).filter((r) => contatoValido(r.nome || r.ramal, r.ramal));
        if (novos.length) await db.batch(novos.map((r) => db.prepare('INSERT INTO contatos (usuario_id, ramal, nome) VALUES (?, ?, ?) ON CONFLICT (usuario_id, ramal) DO NOTHING')
          .bind(alvo.id, r.ramal, (r.nome || `Ramal ${r.ramal}`).slice(0, 80))));
        return ir(volta);
      }
      const id = url.searchParams.get('id') || '', dia = url.searchParams.get('dia') || '';
      if (!/^\d{1,20}$/.test(id) || !dataValida(dia)) return new Response('Não encontrado', { status: 404 });
      const r = await plataforma.audio(env, chave, alvo.plataforma_id, id, dia);
      if (!r) return new Response('Não encontrado', { status: 404 });
      return new Response(r.body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'private, no-store',
        'content-disposition': `inline; filename="gravacao-${id}.mp3"`, 'x-content-type-options': 'nosniff' } });
    } catch (e) {
      console.log('plataforma', caminho, e.name, plataforma.semChave(e.message, chave));
      return new Response('Plataforma indisponível', { status: 502 });
    }
  }
  if (!post && caminho === '/instalador') {
    return new Response(instalador(`${url.origin}/agenda/${alvo.token_agenda}.json`), { headers: {
      'content-type': 'application/octet-stream', 'cache-control': 'no-store',
      'content-disposition': 'attachment; filename="Guivi-Instalar.bat"' } });
  }
  if (post && caminho === '/contato') {
    const c = { nome: campo('nome'), ramal: campo('ramal'), email: campo('email'), telefone: campo('telefone'), celular: campo('celular'), setor: campo('setor') };
    if (!tudoValido(c)) return telaAgenda(db, eu, alvo, url, 'Confira nome, ramal, e-mail e telefones. O ramal não pode ter espaços.', 400);
    const original = campo('original');
    if (!alvo.empresa_id && original && original !== c.ramal) {
      if (await ramalOcupado(db, alvo.id, c.ramal)) return telaAgenda(db, eu, alvo, url, `O ramal ${c.ramal} já existe.`, 400);
      await trocarRamal(db, alvo.id, original, c.ramal);
    }
    await salvarContato(db, alvo, c);
    return ir(volta);
  }
  if (post && caminho.startsWith('/usuario')) {
    // Só a empresa (ou o administrador nela) gerencia os acessos dos ramais
    if (alvo.empresa_id || alvo.admin || alvo.revenda) return new Response('Acesso negado', { status: 403 });
    const falha = (t) => telaAgenda(db, eu, alvo, url, t, 400);
    const senha = campo('senha');
    const nome = campo('nome'), email = campo('email').toLowerCase(), celular = campo('celular'), setor = campo('setor').slice(0, 60);
    const dadosOk = (semCelular) => emailValido(email) && foneValido(celular) && ((semCelular && !celular) || celular.replace(/\D/g, '').length >= 10);
    const emUso = (v, id) => db.prepare('SELECT 1 FROM usuarios WHERE (usuario = ? COLLATE NOCASE OR email = ?) AND id != ?').bind(v, v, id).first();
    // Nome e e-mail vão para a agenda mestre; o celular fica só no cadastro
    const naMestre = (ramal) => db.prepare(`INSERT INTO contatos (usuario_id, ramal, nome, email, setor) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (usuario_id, ramal) DO UPDATE SET nome = excluded.nome, email = excluded.email, setor = excluded.setor`).bind(alvo.id, ramal, nome, email, setor);
    if (caminho === '/usuario') {
      const ramal = campo('ramal'), login = campo('login').toLowerCase();
      if (!contatoValido(nome, ramal) || !dadosOk() || !/^[a-z0-9_.@-]{3,60}$/.test(login) || senha.length < 6)
        return falha('Confira os dados. O celular precisa do DDD e a senha de pelo menos 6 caracteres.');
      for (const v of [login, email].filter(Boolean)) {
        if (await emUso(v, 0)) return falha('Esse login ou e-mail já está em uso.');
      }
      if (await db.prepare('SELECT 1 FROM usuarios WHERE empresa_id = ? AND ramal = ?').bind(alvo.id, ramal).first())
        return falha('Esse ramal já tem um acesso.');
      await db.prepare('INSERT INTO usuarios (empresa, usuario, senha, admin, token_agenda, empresa_id, ramal, email, celular) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)')
        .bind(nome, login, await criarHash(senha), aleatorio(24), alvo.id, ramal, email, celular).run();
      await naMestre(ramal).run();
      return ir(volta);
    }
    const u = await db.prepare('SELECT id, ramal, usuario, senha = \'x:x\' AS servidor FROM usuarios WHERE id = ? AND empresa_id = ?').bind(campo('id'), alvo.id).first();
    if (!u) return new Response('Não encontrado', { status: 404 });
    if (caminho === '/usuario/dados') {
      const trocou = campo('trocou') === '1';
      const ramal = campo('ramal') || u.ramal, login = u.servidor ? u.usuario : (campo('login') || u.usuario).toLowerCase();
      if (login !== u.usuario && (!/^[a-z0-9_.@-]{3,60}$/.test(login) || await emUso(login, u.id))) return falha('Esse login é inválido ou já está em uso.');
      if (!contatoValido(nome, ramal) || !dadosOk(u.servidor)) return falha('Confira os dados. O celular precisa do DDD.');
      if (senha && senha.length < 6) return falha('A senha precisa de pelo menos 6 caracteres.');
      if (trocou && !senha && !u.servidor) return falha('Ao mudar o funcionário, informe a nova senha.');
      if (email && await emUso(email, u.id)) return falha('Esse e-mail já está em uso.');
      if (ramal !== u.ramal) {
        if (await ramalOcupado(db, alvo.id, ramal)) return falha(`O ramal ${ramal} já existe.`);
        await trocarRamal(db, alvo.id, u.ramal, ramal);
      }
      await db.prepare('UPDATE usuarios SET empresa = ?, usuario = ?, email = ?, celular = ? WHERE id = ?').bind(nome, login, email, celular, u.id).run();
      await naMestre(ramal).run();
      if (senha) {
        await db.prepare('UPDATE usuarios SET senha = ?, falhas = 0, bloqueado_ate = 0 WHERE id = ?').bind(await criarHash(senha), u.id).run();
        await db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').bind(u.id).run();
      }
      if (trocou) await db.prepare('DELETE FROM contatos WHERE usuario_id = ?').bind(u.id).run();
      return ir(volta);
    }
    if (caminho === '/usuario/excluir') {
      await db.batch(['DELETE FROM sessoes WHERE usuario_id = ?', 'DELETE FROM contatos WHERE usuario_id = ?', 'DELETE FROM usuarios WHERE id = ?']
        .map((sql) => db.prepare(sql).bind(u.id)));
      return ir(volta);
    }
  }
  if (post && caminho === '/excluir') {
    await db.prepare('DELETE FROM contatos WHERE usuario_id = ? AND ramal = ?').bind(alvo.id, campo('ramal')).run();
    return ir(volta);
  }
  if (post && caminho === '/importar') {
    const { itens, erros } = lerLista(campo('lista'));
    if (erros.length) return telaAgenda(db, eu, alvo, url, `Nada foi importado. Corrija as linhas: ${erros.join(', ')}.`, 400);
    if (itens.length > 1000) return telaAgenda(db, eu, alvo, url, 'Importe no máximo 1000 linhas por vez.', 400);
    if (itens.length) await db.batch(itens.map((c) => gravar(db, alvo.id, c)));
    return ir(volta);
  }
  if (post && caminho === '/novo-endereco') {
    await db.prepare('UPDATE usuarios SET token_agenda = ? WHERE id = ?').bind(aleatorio(24), alvo.id).run();
    return ir(volta);
  }
  return new Response('Não encontrado', { status: 404 });
}

export default {
  fetch: tratar,
  // de hora em hora (ver crons no wrangler.toml)
  scheduled: (evento, env, ctx) => ctx.waitUntil(sincronizarClientes(env).catch((e) => console.log('sincronizar clientes', e.name))),
};
