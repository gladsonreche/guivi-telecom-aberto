# Guia das páginas (site guivitelecom.com.br)

Site estático em `public/` (Cloudflare, assets). Português do Brasil, linguagem simples, voltado a empresas.
CSS `/estilo.css` e JS `/site.js` já prontos: use as classes que existem; não edite esses dois arquivos.

## Esqueleto obrigatório de toda página
```html
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>… | Guivi Telecom</title>
<meta name="description" content="… (única por página)">
<link rel="icon" href="https://guivitelecom.com.br/wp-content/uploads/2024/04/cropped-logo-h-guivi-192x192.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Open+Sans:wght@400;600;700&display=swap">
<link rel="stylesheet" href="/estilo.css">
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo"><div class="caixa">
<a class="marca" href="/"><img src="https://guivitelecom.com.br/wp-content/uploads/2022/10/logo-h-guivi.png" alt="Guivi Telecom"></a>
<button class="abrir-menu" type="button" aria-expanded="false">Menu</button>
<nav class="menu">
<a href="/pabx-em-nuvem">PABX em nuvem</a>
<a href="/planos">Planos</a>
<a href="/discador">Discador</a>
<a href="/revendas">Revendas</a>
<a href="/contato">Contato</a>
<a class="botao contorno" href="https://painel.guivitelecom.com.br">Área do Cliente</a>
</nav>
</div></header>
<main id="conteudo">…</main>
<footer><div class="caixa">
<div class="grade">
<div><h3>Guivi Telecom</h3><p>Telefonia IP em nuvem para empresas.</p></div>
<div><h3>Navegue</h3><ul><li><a href="/pabx-em-nuvem">PABX em nuvem</a></li><li><a href="/planos">Planos</a></li><li><a href="/discador">Guivi Discador</a></li><li><a href="/revendas">Revendas</a></li><li><a href="https://painel.guivitelecom.com.br">Área do Cliente</a></li></ul></div>
<div><h3>Fale com a gente</h3><ul><li><a href="tel:+551532326250">(15) 3232-6250</a></li><li><a href="https://wa.me/551532326250">WhatsApp</a></li><li>R. Cel. Nogueira Padilha, 1055<br>Vila Hortência, Sorocaba – SP</li></ul></div>
</div>
<div class="fim">© 2026 Guivi Telecom · Grupo Reche · <a href="/privacidade">Política de privacidade</a></div>
</div></footer>
<a class="zap" href="https://wa.me/551532326250?text=Ol%C3%A1!%20Vim%20pelo%20site%20da%20Guivi." target="_blank" rel="noopener">WhatsApp</a>
<script src="/site.js"></script>
</body>
</html>
```
Na página atual, ponha `aria-current="page"` no link do menu.

## Fatos permitidos (não invente mais nada)
- Fontes: scratchpad `recursos.md` (o que existe), `pesquisa-site-atual.md` (dados atuais), `pesquisa-mercado.md` (ideias de estrutura).
- Preços (publicados no site atual): R$ 49,90 por ramal em softphone com ligações ilimitadas para fixo e móvel no Brasil; R$ 19,90 por ramal interno (recebe e transfere ligações); R$ 299,00 linha 0800 com pacote de 1000 minutos; portabilidade gratuita DDD 15. Outros planos: "sob consulta". Não escreva "por mês" nem "sem fidelidade". Acrescente "Preços sujeitos a alteração".
- NÃO usar: 298,50, 647,40, "até 70%", e-mails, CNPJ, selo Anatel, depoimentos, nomes/logos de clientes, números de clientes, uptime, teste grátis, ligação pelo navegador, app de celular, URA/filas/DID no painel, botões Transferir/Retorno ou clicar-para-ligar dentro do painel, nomes de fornecedores (MegaVoip, NextBilling, VarPhonex). Atualização automática só da agenda, não do programa.
- Gravação de chamadas: citar que depende de estar ativada no plano e que o uso segue a lei/LGPD.
- Discador: download em https://painel.guivitelecom.com.br/baixar/GuiviDiscador-Instalar.exe (Windows). O aviso de licença (baseado no MicroSIP, GPL v2, direito ao código-fonte) saiu da página a pedido do dono e segue dentro do instalador (LICENCA.txt e GPL-2.txt): não tirar de lá. O instalador não tem assinatura digital; o Windows pode mostrar um aviso.

## Visual
Ícones: SVG inline desenhados por você, dentro de `.icone`. Ilustrações de tela: HTML/SVG próprio com dados fictícios (Ana, ramal 10…), sem imagens de terceiros. Estilos extras pontuais: `<style>` na própria página. Precisa funcionar em 375px sem rolagem horizontal.
