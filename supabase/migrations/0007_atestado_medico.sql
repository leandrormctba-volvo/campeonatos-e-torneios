-- Atestado médico: data de emissão, o que o médico escreveu e a leitura automática feita no aparelho de quem envia.
-- A leitura é só uma ajuda: quem confirma a data e a aptidão é um administrador.
-- Como usar: no Supabase, "SQL Editor", cole o arquivo inteiro e clique em "Run". Rode uma vez só.

begin;

alter table public.documentos
  add column emissao date,
  add column aptidao text check (aptidao in ('apto', 'restricao', 'inapto')),
  add column leitura jsonb;

-- Guarda só os campos esperados. O texto do atestado nunca vem para o banco.
create function privado.leitura_limpa(p jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare v_data date; v_prazo int;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return null; end if;
  begin v_data := (p ->> 'data')::date; exception when others then v_data := null; end;
  begin v_prazo := (p ->> 'prazo')::int; exception when others then v_prazo := null; end;
  return jsonb_build_object(
    'data', case when v_data between date '2000-01-01' and (now() at time zone 'America/Sao_Paulo')::date then v_data end,
    'apto', case when p ->> 'apto' in ('apto', 'restricao', 'inapto') then p ->> 'apto' end,
    'nome', case when jsonb_typeof(p -> 'nome') = 'boolean' then p -> 'nome' end,
    'prazo', case when v_prazo between 1 and 364 then v_prazo end,
    'nota', case when p ->> 'nota' in ('geral', 'afastamento') then p ->> 'nota' end,
    'duvida', coalesce(p -> 'duvida' = 'true'::jsonb, false));
end $$;

drop function public.registrar_documento(uuid, text, text);
create function public.registrar_documento(p_pessoa uuid, p_nome text, p_caminho text, p_leitura jsonb default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_conta();
  if not exists (select 1 from public.pessoas where id = p_pessoa and resp_id = auth.uid()) then raise exception 'Esta pessoa não é da sua conta.'; end if;
  if split_part(p_caminho, '/', 1) <> auth.uid()::text or not exists (select 1 from storage.objects where bucket_id = 'atestados' and name = p_caminho) then raise exception 'O arquivo não chegou. Envie de novo.'; end if;
  if (select count(*) from public.documentos where pessoa_id = p_pessoa) >= 10 then raise exception 'Limite de 10 documentos por pessoa. Remova um antigo.'; end if;
  insert into public.documentos (pessoa_id, nome, caminho, leitura) values (p_pessoa, left(p_nome, 150), p_caminho, privado.leitura_limpa(p_leitura));
end $$;

-- Aprovar exige a data do atestado e a aptidão; sem elas não dá para saber a validade.
drop function public.avaliar_documento(uuid, text);
create function public.avaliar_documento(p_documento uuid, p_situacao text, p_emissao date default null, p_aptidao text default null) returns void language plpgsql security definer set search_path = '' as $$
declare v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform privado.exige_admin();
  if p_situacao is null or p_situacao not in ('ok', 'nao') then raise exception 'Situação inválida.'; end if;
  if p_situacao = 'ok' and (p_emissao is null or p_aptidao is null or p_aptidao not in ('apto', 'restricao')) then raise exception 'Informe a data do atestado e o que o médico escreveu.'; end if;
  if p_situacao = 'nao' and p_aptidao is not null and (p_aptidao <> 'inapto' or p_emissao is null) then raise exception 'Informe a data do atestado e o que o médico escreveu.'; end if;
  if p_emissao > v_hoje then raise exception 'A data do atestado não pode ser depois de hoje.'; end if;
  if p_emissao < date '2000-01-01' then raise exception 'Confira o ano da data do atestado.'; end if;
  update public.documentos set situacao = p_situacao, emissao = p_emissao, aptidao = p_aptidao, avaliado_por = auth.uid(), avaliado_em = now() where id = p_documento;
  if not found then raise exception 'Documento não encontrado.'; end if;
end $$;

create or replace function privado.docs(p_pessoa uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'tipo', d.tipo, 'caminho', d.caminho, 'st', d.situacao,
    'em', (d.criado_em at time zone 'America/Sao_Paulo')::date, 'emissao', d.emissao, 'aptidao', d.aptidao, 'leitura', d.leitura,
    'aberto', (select (max(a.em) at time zone 'America/Sao_Paulo')::date from public.aberturas a where a.documento_id = d.id)) order by d.criado_em), '[]')
  from public.documentos d where d.pessoa_id = p_pessoa
$$;

revoke all on function privado.leitura_limpa(jsonb), public.registrar_documento(uuid, text, text, jsonb), public.avaliar_documento(uuid, text, date, text) from public, anon, authenticated;
grant execute on function public.registrar_documento(uuid, text, text, jsonb), public.avaliar_documento(uuid, text, date, text) to authenticated;

commit;
