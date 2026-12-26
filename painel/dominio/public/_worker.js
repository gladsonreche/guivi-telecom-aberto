// Só repassa os pedidos do domínio para o painel (Worker painel-guivi). O código fica em um lugar só.
export default { fetch: (pedido, env) => env.PAINEL.fetch(pedido) };
