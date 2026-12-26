# Guivi Telecom

- `site/`: site guivitelecom.com.br (Cloudflare, worker `site-guivi`)
- `painel/`: Área do Cliente (worker `painel-guivi`, banco D1)
- `discador-teste/`: Guivi Discador (MicroSIP modificado, GPL v2) e instalador
- `agenda-microsip/`, `transferencia/`: instaladores auxiliares

## Fora do repositório (de propósito)

- Senhas e chaves: ficam nos segredos do Cloudflare.
- Dados de clientes e bancos locais.
- pjproject 2.17 e SQLiteCpp 3.4.0: baixar dos sites oficiais. O `config_site.h` do pjproject está incluído.

## Em outra máquina

`cd painel`, `npm install`. Para publicar, entrar no Cloudflare com `npx wrangler login`.
