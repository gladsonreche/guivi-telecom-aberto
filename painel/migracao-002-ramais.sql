-- Rodar uma única vez: acessos por ramal e telefones
ALTER TABLE usuarios ADD COLUMN empresa_id INTEGER;
ALTER TABLE usuarios ADD COLUMN ramal TEXT NOT NULL DEFAULT '';
ALTER TABLE usuarios ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE usuarios ADD COLUMN celular TEXT NOT NULL DEFAULT '';
ALTER TABLE contatos ADD COLUMN telefone TEXT NOT NULL DEFAULT '';
ALTER TABLE contatos ADD COLUMN celular TEXT NOT NULL DEFAULT '';
