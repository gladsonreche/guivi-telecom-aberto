CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY,
  empresa TEXT NOT NULL,
  usuario TEXT NOT NULL UNIQUE,
  senha TEXT NOT NULL,
  admin INTEGER NOT NULL DEFAULT 0,
  token_agenda TEXT NOT NULL UNIQUE,
  falhas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate INTEGER NOT NULL DEFAULT 0,
  empresa_id INTEGER, -- preenchido nos usuários de ramal
  ramal TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  celular TEXT NOT NULL DEFAULT '' -- contato do funcionário; só a empresa e a Guivi veem
  ,revenda INTEGER NOT NULL DEFAULT 0 -- 1 = conta de revenda
  ,revenda_id INTEGER -- revenda dona da empresa
  ,plataforma_id INTEGER -- número na plataforma de telefonia
);
CREATE TABLE IF NOT EXISTS sessoes (
  token TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  expira INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS contatos (
  usuario_id INTEGER NOT NULL,
  ramal TEXT NOT NULL,
  nome TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  telefone TEXT NOT NULL DEFAULT '',
  celular TEXT NOT NULL DEFAULT '',
  setor TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (usuario_id, ramal)
);
-- erros de senha de logins que ainda não têm cadastro no painel (conferidos no servidor)
CREATE TABLE IF NOT EXISTS tentativas (
  login TEXT PRIMARY KEY,
  falhas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate INTEGER NOT NULL DEFAULT 0
);
