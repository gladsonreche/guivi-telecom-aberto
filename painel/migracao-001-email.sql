-- Rodar uma única vez em um banco criado antes do campo e-mail
ALTER TABLE contatos ADD COLUMN email TEXT NOT NULL DEFAULT '';
