// Leitura dos dados da plataforma de telefonia (API NextBilling). Só consulta, menos gravarRamalDeTeste.
// Regra: nada vindo de lá é guardado e só os campos escolhidos aqui chegam à tela
// (a lista de ramais traz senhas: só são comparadas no login e descartadas).

export const mesmoId = (a, b) => a != null && b != null && String(a) !== '' && Number(a) === Number(b);

// Usa a chave da própria revenda quando houver (NEXT_TOKEN_19); senão a geral (NEXT_TOKEN).
export function chaveDe(env, idRevenda) {
  // trim: valor colado às vezes vem com espaço ou quebra de linha
  const token = String(env[`NEXT_TOKEN_${idRevenda}`] || env.NEXT_TOKEN || '').trim();
  const key = String(env[`NEXT_KEY_${idRevenda}`] || env.NEXT_KEY || '').trim();
  return token && key ? { token, key } : null;
}

// Texto de erro para o registro do servidor, sem a chave
export const semChave = (texto, chave) => [chave.token, chave.key]
  .flatMap((v) => [v, encodeURIComponent(v)])
  .reduce((t, v) => t.replaceAll(v, '***'), String(texto)).slice(0, 300);

async function pedir(env, chave, recurso, resto = '', query = {}) {
  const base = env.NEXT_URL || 'https://sip.megavoip.com.br';
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null)).toString();
  const url = `${base}/api/${recurso}/${encodeURIComponent(chave.token)}/${encodeURIComponent(chave.key)}${resto}${q ? `?${q}` : ''}`;
  const r = await (env.buscar || fetch)(url, { signal: AbortSignal.timeout(15000), redirect: 'manual' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

async function json(env, chave, recurso, resto, query) {
  const j = await (await pedir(env, chave, recurso, resto, query)).json();
  if (j.error && !['0', 'false'].includes(String(j.error))) throw new Error(`recusado pela plataforma: ${j.msg ?? j.message ?? j.error}`);
  return j;
}

const linhas = (j) => Array.isArray(j.data) ? j.data : [];

// listDevices e listDevicesRegistered vêm agrupados: data[] por cliente, cada um com o seu data[]
function doBloco(j, cliente) {
  const blocos = linhas(j);
  if (!blocos.length) return [];
  const bloco = blocos.find((b) => mesmoId(b.id_cliente, cliente));
  if (!bloco) throw new Error('a resposta é de outro cliente');
  return linhas(bloco);
}

// Assinantes agrupados por revenda. Só saem daqui os números e o nome da empresa.
// A própria plataforma confere o login do assinante (o mesmo do painel principal). Não usa a chave da API.
export async function conferirAssinante(env, usuario, senha) {
  const r = await (env.buscar || fetch)(`${env.NEXT_URL || 'https://sip.megavoip.com.br'}/security/validate`, {
    method: 'POST', body: new URLSearchParams({ action: 'api_login', username: usuario, password: senha }),
    signal: AbortSignal.timeout(15000), redirect: 'manual',
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()).logged === true;
}

// Única gravação no servidor: tela de teste do administrador, presa a um cliente criado para isso.
export const CLIENTE_DE_TESTE = 311;
export async function gravarRamalDeTeste(env, chave, dados) {
  // nada que aponte para outro cliente ou para um ramal que já existe
  const corpo = Object.fromEntries(Object.entries(dados).filter(([k]) => /^id_(plano|plano_sms|perfil)$/.test(k) || !/^(id|.*_id|id_.*)$/i.test(k)));
  // o servidor pede "o ID do Assinante" sem dizer o nome do campo: vão os prováveis, todos fixos no cliente de teste
  corpo.id_cliente = corpo.id_assinante = corpo.id_customer = CLIENTE_DE_TESTE;
  const base = env.NEXT_URL || 'https://sip.megavoip.com.br';
  const r = await (env.buscar || fetch)(`${base}/api/manageDevices/${encodeURIComponent(chave.token)}/${encodeURIComponent(chave.key)}/${CLIENTE_DE_TESTE}`, {
    method: 'PUT', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(15000), redirect: 'manual',
  });
  const resposta = semChave(await r.text(), chave).replace(/("[^"]*(?:password|senha|token|key)[^"]*"\s*:\s*)"[^"]*"/gi, '$1"***"');
  return { status: r.status, enviado: corpo, resposta };
}

export async function assinantes(env, chave) {
  const j = await json(env, chave, 'listCustomers');
  return linhas(j).map((r) => ({
    revenda: Number(r.id_revenda), nome: String(r.nome_fantasia ?? ''),
    clientes: linhas(r).map((c) => ({ id: Number(c.id), nome: String(c.nome_fantasia || c.razao_social || ''),
      usuarios: (Array.isArray(c.users) ? c.users : []).map((u) => String(u?.username ?? u)) })),
  }));
}

// Acha o ramal pelo login e diz se a senha é a "do portal". A senha do servidor não sai desta função.
export async function conferirRamal(env, chave, cliente, login, senha) {
  const d = doBloco(await json(env, chave, 'listDevices', `/${cliente}`), cliente)
    .find((x) => mesmoId(x.id_cliente, cliente) && String(x.username ?? '').toLowerCase() === login);
  if (!d) return null;
  const certa = String(d.portal_password ?? '');
  const [a, b] = await Promise.all([certa, senha].map((t) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
  const outro = new Uint8Array(b);
  const diferenca = new Uint8Array(a).reduce((dif, x, i) => dif | (x ^ outro[i]), 0);
  return { ramal: String(d.linha_ip ?? ''), nome: String(d.callerid_name ?? ''), usuario: String(d.username),
    portal: Boolean(certa && senha && !diferenca) };
}

export async function camposDeRamal(env, chave, cliente) {
  const d = doBloco(await json(env, chave, 'listDevices', `/${cliente}`), cliente);
  return [...new Set(d.flatMap((x) => Object.keys(x)))];
}

export async function ramais(env, chave, cliente) {
  const [lista, registro] = await Promise.all([
    json(env, chave, 'listDevices', `/${cliente}`),
    json(env, chave, 'listDevicesRegistered', `/${cliente}`).catch(() => null),
  ]);
  // cada ramal também traz o cliente; os de outro são descartados
  const meus = doBloco(lista, cliente).filter((d) => mesmoId(d.id_cliente, cliente));
  const temRegistro = registro && linhas(registro).some((b) => mesmoId(b.id_cliente, cliente));
  const situacao = new Map((temRegistro ? doBloco(registro, cliente) : []).map((d) => [String(d.device_id), d]));
  return meus.map((d) => {
    const s = situacao.get(String(d.id));
    return {
      ramal: String(d.linha_ip ?? ''),
      login: String(d.username ?? ''),
      nome: String(d.callerid_name ?? ''),
      numero: String(d.callerid_num ?? ''),
      conectado: s ? [true, 1, '1', 'true'].includes(s.device_registered) : null,
    };
  }).sort((a, b) => a.ramal.localeCompare(b.ramal, 'pt-BR', { numeric: true }));
}

// Só passam as linhas que a plataforma marca como deste cliente
const doCliente = (j, cliente) => linhas(j).filter((d) => mesmoId(d.customer_id, cliente));
const chamada = (d) => ({
  id: String(d.record_id ?? d.id ?? ''), data: String(d.calldate ?? ''), origem: String(d.source ?? ''),
  destino: String(d.destination ?? ''), regiao: String(d.region ?? ''), duracao: d.duration, valor: d.total_price,
});

export async function ligacoes(env, chave, cliente, de, ate, inicio) {
  const j = await json(env, chave, 'cdr', `/${cliente}`, { date_ini: de, date_end: ate, start: inicio, limit: 100 });
  return { total: Number(j.total_records) || 0, itens: doCliente(j, cliente).map(chamada) };
}

export async function gravacoes(env, chave, cliente, de, ate, inicio, limite = 100) {
  const j = await json(env, chave, 'recording', `/${cliente}`, { date_ini: de, date_end: ate, start: inicio, limit: limite });
  return { total: Number(j.total_records) || 0, itens: doCliente(j, cliente).map(chamada) };
}

// O download da plataforma só pede o número da gravação, então antes confirmamos que ela é deste cliente
export async function audio(env, chave, cliente, id, dia) {
  for (let inicio = 0; inicio < 5000; inicio += 500) {
    const { total, itens } = await gravacoes(env, chave, cliente, dia, dia, inicio, 500);
    if (itens.some((g) => g.id === id)) return pedir(env, chave, 'recording', '/', { id_record: id, is_download: 1 });
    if (inicio + 500 >= total) break;
  }
  return null;
}
