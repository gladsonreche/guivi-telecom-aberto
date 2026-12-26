// Confere usuário e senha no próprio servidor de ramais (SIP por TCP).
// É um REGISTER sem Contact: só consulta, não registra nem derruba o telefone de ninguém.
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function conferirSip(env, servidor, usuario, senha) {
  const conectar = env.conectar ?? (await import('cloudflare:sockets')).connect;
  const md5 = env.md5 ?? (async (t) => hex(await crypto.subtle.digest('MD5', new TextEncoder().encode(t))));
  if (!/^[^\s<>"@:;]{1,64}$/.test(usuario)) return false;

  const socket = conectar({ hostname: servidor, port: 5060 });
  const escrita = socket.writable.getWriter(), leitura = socket.readable.getReader();
  const uri = `sip:${servidor}`, id = hex(crypto.getRandomValues(new Uint8Array(8)));
  const pedir = async (cseq, autorizacao = '') => {
    await escrita.write(new TextEncoder().encode([`REGISTER ${uri} SIP/2.0`,
      `Via: SIP/2.0/TCP painel.invalid;branch=z9hG4bK${id}${cseq};rport`, 'Max-Forwards: 70',
      `From: <sip:${usuario}@${servidor}>;tag=${id}`, `To: <sip:${usuario}@${servidor}>`,
      `Call-ID: ${id}@painel.invalid`, `CSeq: ${cseq} REGISTER`, ...(autorizacao ? [autorizacao] : []),
      'Content-Length: 0', '', ''].join('\r\n')));
    let texto = '';
    // respostas provisórias (100 Trying) vêm antes da definitiva
    for (;;) {
      const fim = texto.indexOf('\r\n\r\n');
      if (fim >= 0 && /^SIP\/2\.0 1\d\d/.test(texto)) { texto = texto.slice(fim + 4); continue; }
      if (fim >= 0) return texto;
      const { value, done } = await leitura.read();
      if (done || texto.length > 8192) throw new Error('resposta incompleta');
      texto += new TextDecoder().decode(value);
    }
  };

  let relogio;
  const conversa = (async () => {
    const desafio = await pedir(1);
    const linha = /^(WWW|Proxy)-Authenticate:\s*Digest\s+(.*)$/im.exec(desafio);
    if (!linha) throw new Error('servidor não pediu senha');
    const p = Object.fromEntries([...linha[2].matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]*))/g)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3]]));
    const ha1 = await md5(`${usuario}:${p.realm}:${senha}`), ha2 = await md5(`REGISTER:${uri}`);
    const qop = /(^|,)\s*auth\s*(,|$)/.test(p.qop ?? '');
    const resposta = await md5(qop ? `${ha1}:${p.nonce}:00000001:${id}:auth:${ha2}` : `${ha1}:${p.nonce}:${ha2}`);
    const campos = [`username="${usuario}"`, `realm="${p.realm}"`, `nonce="${p.nonce}"`, `uri="${uri}"`, `response="${resposta}"`, 'algorithm=MD5',
      ...(p.opaque ? [`opaque="${p.opaque}"`] : []), ...(qop ? ['qop=auth', 'nc=00000001', `cnonce="${id}"`] : [])];
    const fim = await pedir(2, `${linha[1] === 'Proxy' ? 'Proxy-' : ''}Authorization: Digest ${campos.join(', ')}`);
    return /^SIP\/2\.0 200/.test(fim);
  })();
  try {
    return await Promise.race([conversa, new Promise((_, falhar) => { relogio = setTimeout(() => falhar(new Error('servidor demorou')), 8000); })]);
  } finally {
    clearTimeout(relogio);
    conversa.catch(() => {});
    await socket.close();
  }
}
