// Contratação on-line: cria o cliente e a assinatura mensal no Asaas e manda para a fatura deles.
// Nada é guardado aqui; cartão e Pix são digitados só na página do Asaas.

const PRECOS = { tronco: 5990, ramal: 2990, zero800: 29900 }; // centavos; iguais aos da página
const MAX_RAMAIS = 20; // acima disso, só pela equipe (proteção contra fraude)
const WHATS = 'https://wa.me/551532326250';

const reais = (c) => (c / 100).toFixed(2).replace('.', ',');
const digitos = (t) => String(t ?? '').replace(/\D/g, '');

function digitoVerificador(numero, pesos) {
  const resto = pesos.reduce((s, p, i) => s + p * Number(numero[i]), 0) % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function documentoValido(valor) {
  const d = digitos(valor);
  if (/^(\d)\1+$/.test(d)) return false;
  const pesos = d.length === 11 ? [[10, 9, 8, 7, 6, 5, 4, 3, 2], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]]
    : d.length === 14 ? [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]] : null;
  return Boolean(pesos) && pesos.every((p) => digitoVerificador(d, p) === Number(d[p.length]));
}

export function lerPedido(f) {
  const texto = (n, max) => String(f.get(n) ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
  const p = {
    nome: texto('nome', 100), documento: digitos(f.get('documento')), email: texto('email', 100),
    celular: digitos(f.get('celular')), tronco: f.get('tronco') === 'sim', zero800: f.get('zero800') === 'sim',
    ramais: Number(f.get('ramais')), portar: digitos(f.get('portar')).slice(0, 11),
  };
  const erros = [];
  if (p.nome.length < 3) erros.push('Informe o nome ou a razão social.');
  if (!documentoValido(p.documento)) erros.push('CPF ou CNPJ inválido.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) erros.push('E-mail inválido.');
  if (!/^\d{2}9\d{8}$/.test(p.celular)) erros.push('Informe o celular com DDD, 11 números.');
  if (!p.tronco && !p.zero800) erros.push('Escolha o tronco, a linha 0800 ou os dois.');
  if (!Number.isInteger(p.ramais) || p.ramais < 1 || p.ramais > MAX_RAMAIS) erros.push(`Escolha de 1 a ${MAX_RAMAIS} ramais.`);
  if (p.portar && p.portar.length < 10) erros.push('No número para portabilidade, informe o DDD junto.');
  if (f.get('aceite') !== 'sim') erros.push('É preciso aceitar os termos.');
  p.total = (p.tronco ? PRECOS.tronco : 0) + (p.zero800 ? PRECOS.zero800 : 0) + PRECOS.ramal * (p.ramais || 0);
  return { pedido: p, erros };
}

export const resumo = (p) => [
  p.tronco && `Tronco R$ ${reais(PRECOS.tronco)}`,
  `${p.ramais} ramal(is) x R$ ${reais(PRECOS.ramal)}`,
  p.zero800 && `Linha 0800 R$ ${reais(PRECOS.zero800)}`,
  p.portar ? `Portabilidade do número ${p.portar}` : 'Número novo',
].filter(Boolean).join(' | ');

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const pagina = (titulo, corpo, status = 200) => new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${titulo} | Guivi Telecom</title>
<link rel="stylesheet" href="/estilo.css"></head><body><main><section><div class="caixa cartao" style="max-width:640px">
<h1 style="font-size:1.6rem">${titulo}</h1>${corpo}<p><a href="/contratar">Voltar</a></p></div></section></main></body></html>`,
{ status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

const zap = (texto) => `<p><a class="botao" href="${WHATS}?text=${encodeURIComponent(texto)}">Continuar pelo WhatsApp</a></p>`;

async function asaas(env, caminho, corpo) {
  const r = await (env.buscar || fetch)(`${env.ASAAS_URL}${caminho}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { access_token: env.ASAAS_KEY, 'content-type': 'application/json', 'user-agent': 'site-guivi/1.0' },
    body: corpo && JSON.stringify(corpo),
    signal: AbortSignal.timeout(15000),
  });
  // o corpo do erro pode repetir dados do cliente: registra só o código
  if (!r.ok) throw new Error(`Asaas ${caminho.split('?')[0]} HTTP ${r.status}`);
  return r.json();
}

export async function contratar(request, env) {
  const origem = request.headers.get('origin');
  if (origem && new URL(origem).host !== new URL(request.url).host) return new Response('recusado', { status: 403 });
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (env.LIMITE && !(await env.LIMITE.limit({ key: ip })).success) {
    return pagina('Muitas tentativas', '<p>Espere um minuto e tente de novo.</p>', 429);
  }
  const f = await request.formData();
  if (f.get('site')) return new Response('recusado', { status: 400 }); // campo escondido: só robô preenche

  const { pedido: p, erros } = lerPedido(f);
  if (erros.length) return pagina('Confira os dados', `<ul class="lista">${erros.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`, 400);

  const texto = `Olá! Quero contratar: ${resumo(p)}. Total R$ ${reais(p.total)} por mês.`;
  if (!env.ASAAS_KEY) {
    return pagina('Pagamento on-line em breve', `<p>Nada foi cobrado. Envie o seu pedido pelo WhatsApp.</p>${zap(texto)}`);
  }
  try {
    const cliente = await asaas(env, '/customers', { name: p.nome, cpfCnpj: p.documento, email: p.email, mobilePhone: p.celular });
    const assinatura = await asaas(env, '/subscriptions', {
      customer: cliente.id, billingType: 'UNDEFINED', cycle: 'MONTHLY', value: p.total / 100,
      // primeiro vencimento: hoje, no horário de Brasília
      nextDueDate: new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10),
      description: resumo(p).slice(0, 500),
    });
    // a primeira fatura pode levar um instante para aparecer
    for (let i = 0; i < 4; i++) {
      const url = (await asaas(env, `/subscriptions/${encodeURIComponent(assinatura.id)}/payments`)).data?.[0]?.invoiceUrl;
      if (url?.startsWith('https://')) return Response.redirect(url, 303);
      await new Promise((ok) => setTimeout(ok, env.ESPERA ?? 800));
    }
    return pagina('Pedido registrado', `<p>A fatura será enviada para o seu e-mail. Não faça o pedido de novo.</p>${zap(texto)}`);
  } catch (e) {
    console.log('contratar:', e.message);
    return pagina('Não deu para gerar a cobrança', `<p>Fale com a gente antes de tentar de novo.</p>${zap(texto)}`, 502);
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/contratar' && request.method === 'POST') return contratar(request, env);
    return env.ASSETS.fetch(request);
  },
};
