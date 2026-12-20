-- Desliga o código no celular dos administradores durante os testes. A senha sozinha volta a valer.
-- Como usar: no Supabase, "SQL Editor", cole o arquivo inteiro e clique em "Run".
-- Para religar, antes de cadastrar pessoas de verdade: troque "select true" pela linha comentada, rode de novo
-- e mude codigoAdmin para true em js/config.js.

create or replace function privado.com_codigo() returns boolean language sql stable set search_path = '' as
$$ select true $$;
-- $$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$;
