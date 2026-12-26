// Menu do celular e formulário que abre o WhatsApp (nada é enviado nem guardado no site).
const botao = document.querySelector('.abrir-menu');
const menu = document.querySelector('.menu');
botao?.addEventListener('click', () => {
  const aberto = menu.classList.toggle('aberto');
  botao.setAttribute('aria-expanded', aberto);
});

document.querySelector('[data-zap]')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const linhas = [...new FormData(e.target)]
    .filter(([, v]) => v.trim())
    .map(([campo, v]) => `${campo}: ${v.trim()}`);
  const texto = ['Olá! Vim pelo site da Guivi Telecom.', ...linhas].join('\n');
  window.open('https://wa.me/551532326250?text=' + encodeURIComponent(texto), '_blank', 'noopener');
});

// Total do pedido na página Contratar (o servidor calcula de novo; este é só para mostrar).
const pedido = document.getElementById('pedido');
pedido?.addEventListener('input', () => {
  const c = (pedido.tronco.checked ? 5990 : 0) + (pedido.zero800.checked ? 29900 : 0) + 2990 * (Number(pedido.ramais.value) || 0);
  document.getElementById('total').textContent = (c / 100).toFixed(2).replace('.', ',');
});
pedido?.addEventListener('submit', () => { pedido.querySelector('button').disabled = true; });
