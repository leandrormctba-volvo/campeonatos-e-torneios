-- Código no celular para administradores, registro de quem abre atestados, exclusão de contas e três perfis:
-- associado, administrador, e administrador que também joga.
-- Como usar: no Supabase, "SQL Editor", cole o arquivo inteiro e clique em "Run" (uma vez só, depois do 0003).

begin;

-- ================= 1. Código no celular =================
-- A senha sozinha não dá mais poder de administrador: a sessão precisa ter passado pelo código (aal2).
create function privado.com_codigo() returns boolean language sql stable set search_path = '' as
$$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$;

create or replace function privado.admin() returns boolean language sql stable security definer set search_path = '' as
$$ select privado.com_codigo() and exists (select 1 from public.perfis where id = auth.uid() and admin and situacao = 'ok') $$;

-- Sem o código, a conta de administrador também não faz o que um associado faz.
create or replace function privado.aprovado() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.perfis where id = auth.uid() and situacao = 'ok' and (not admin or privado.com_codigo())) $$;

create or replace function privado.exige_conta() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare p public.perfis;
begin
  select * into p from public.perfis where id = auth.uid();
  if p.id is null then raise exception 'Entre na sua conta para continuar.'; end if;
  if p.situacao <> 'ok' then raise exception 'Seu cadastro ainda não foi aprovado pela organização.'; end if;
  if p.admin and not privado.com_codigo() then raise exception 'Digite o código do celular para continuar.'; end if;
  return auth.uid();
end $$;

-- ================= 2. Quem abriu cada atestado =================
create table public.aberturas (
  id bigint generated always as identity primary key,
  documento_id uuid references public.documentos (id) on delete set null,  -- o registro continua se o arquivo for apagado
  pessoa_id uuid not null references public.pessoas (id) on delete cascade, -- e some com a conta da pessoa
  arquivo text not null,
  caminho text not null,
  quem uuid references public.perfis (id) on delete set null,
  quem_nome text not null,
  em timestamptz not null default now()
);
create index on public.aberturas (documento_id);
create index on public.aberturas (pessoa_id);
alter table public.aberturas enable row level security;
revoke all on public.aberturas from public, anon, authenticated;

-- O administrador só consegue ler o arquivo depois de passar por aqui, e aqui fica registrado.
create function public.abrir_documento(p_documento uuid) returns text language plpgsql security definer set search_path = '' as $$
declare d public.documentos; v_resp uuid; v_nome text;
begin
  if not exists (select 1 from public.perfis where id = auth.uid()) then raise exception 'Entre na sua conta para continuar.'; end if;
  select * into d from public.documentos where id = p_documento;
  select resp_id into v_resp from public.pessoas where id = d.pessoa_id;
  if v_resp is distinct from auth.uid() then
    perform privado.exige_admin();
    if d.id is null then raise exception 'Documento não encontrado.'; end if;
    select nome into v_nome from public.pessoas where id = auth.uid();
    insert into public.aberturas (documento_id, pessoa_id, arquivo, caminho, quem, quem_nome) values (d.id, d.pessoa_id, d.nome, d.caminho, auth.uid(), v_nome);
  end if;
  return d.caminho;
end $$;

create function privado.abriu_agora(p_caminho text) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.admin() and exists (select 1 from public.aberturas a
    where a.caminho = p_caminho and a.quem = auth.uid() and a.em > now() - interval '1 minute')
$$;

create function public.ver_aberturas() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('pessoa', x.nome, 'arquivo', x.arquivo, 'quem', x.quem_nome, 'em', x.em) order by x.em desc), '[]')
    from (select p.nome, a.arquivo, a.quem_nome, a.em from public.aberturas a join public.pessoas p on p.id = a.pessoa_id order by a.em desc limit 200) x);
end $$;

-- O dono do atestado vê quando a organização abriu pela última vez.
create or replace function privado.docs(p_pessoa uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'tipo', d.tipo, 'caminho', d.caminho, 'st', d.situacao,
    'em', (d.criado_em at time zone 'America/Sao_Paulo')::date,
    'aberto', (select (max(a.em) at time zone 'America/Sao_Paulo')::date from public.aberturas a where a.documento_id = d.id)) order by d.criado_em), '[]')
  from public.documentos d where d.pessoa_id = p_pessoa
$$;

drop policy "dono e administracao leem atestado" on storage.objects;
create policy "dono e administracao leem atestado" on storage.objects for select to authenticated
  using (bucket_id = 'atestados' and (split_part(name, '/', 1) = auth.uid()::text or privado.abriu_agora(name)));

-- ================= 3. Perfis =================
-- admin = falso: associado. admin: administrador. admin e joga: administrador que também se inscreve.
alter table public.perfis add column joga boolean not null default false;

create function public.mudar_perfil(p_perfil uuid, p_tipo text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  if p_tipo is null or p_tipo not in ('associado', 'admin', 'ambos') then raise exception 'Perfil inválido.'; end if;
  if p_perfil = auth.uid() and p_tipo = 'associado' then raise exception 'Você não pode tirar o seu próprio acesso de administrador. Peça a outro administrador.'; end if;
  update public.perfis set admin = p_tipo <> 'associado', joga = p_tipo = 'ambos' where id = p_perfil and situacao = 'ok';
  if not found then raise exception 'Aprove o cadastro antes de mudar o perfil.'; end if;
end $$;

create or replace function privado.usuario(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'nome', p.nome, 'nasc', p.nasc, 'matricula', f.matricula, 'admin', f.admin, 'joga', f.joga, 'situacao', f.situacao, 'email', lower(u.email), 'docs', privado.docs(f.id),
    'dependentes', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'nasc', d.nasc, 'parentesco', d.parentesco, 'docs', privado.docs(d.id)) order by d.criado_em), '[]')
                    from public.pessoas d where d.resp_id = f.id and d.id <> f.id))
  from public.perfis f join public.pessoas p on p.id = f.id join auth.users u on u.id = f.id where f.id = p_id
$$;

create or replace function public.buscar_pessoas(p_busca text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v text := translate(lower(privado.limpo(p_busca)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc');
begin
  perform privado.exige_conta();
  if length(v) < 3 then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nome', x.nome, 'dep', x.dep)), '[]') from (
    select p.id, p.nome, p.id <> p.resp_id dep from public.pessoas p join public.perfis f on f.id = p.resp_id
    where (not f.admin or f.joga) and f.situacao = 'ok' and strpos(translate(lower(p.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), v) > 0 order by p.nome limit 6) x);
end $$;

-- ================= 4. Excluir contas =================
-- O aplicativo apaga primeiro os arquivos e depois chama a exclusão. O banco não aceita a ordem contrária.
alter table public.perfis add column saindo_em timestamptz;   -- um administrador começou a excluir esta pessoa

create function privado.apagar_conta(p_perfil uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; v_meus uuid[]; v_novo uuid; r record;
begin
  if exists (select 1 from storage.objects where bucket_id = 'atestados' and split_part(name, '/', 1) = p_perfil::text) then
    raise exception 'Ainda há atestados para apagar. Tente de novo.';
  end if;
  select lower(email) into v_email from auth.users where id = p_perfil and email_confirmed_at is not null;
  select array_agg(id) into v_meus from public.pessoas where resp_id = p_perfil;

  -- trava as etapas, sempre na mesma ordem, para ninguém sortear no meio
  perform 1 from public.etapas where id in (select t.etapa_id from public.equipes t where t.rep_id = p_perfil
      union select m.etapa_id from public.membros m where m.pessoa_id = any (v_meus) or m.email = v_email) order by id for update;

  -- sem sorteio: sai da inscrição; a equipe passa para outro atleta confirmado ou, sem ninguém, é cancelada
  delete from public.membros m using public.etapas e where e.id = m.etapa_id and e.sorteio is null and (m.pessoa_id = any (v_meus) or m.email = v_email);
  for r in select t.id from public.equipes t join public.etapas e on e.id = t.etapa_id where t.rep_id = p_perfil and e.sorteio is null loop
    v_novo := null;
    select p.resp_id into v_novo from public.membros m join public.pessoas p on p.id = m.pessoa_id where m.equipe_id = r.id and m.st = 'ok' order by m.id limit 1;
    if v_novo is null then delete from public.equipes where id = r.id; else update public.equipes set rep_id = v_novo where id = r.id; end if;
  end loop;

  -- já sorteado: os jogos e a classificação ficam, sem o nome
  for r in select unnest(v_meus) id, floor(random() * 9000)::int + 1000 n loop
    update public.membros set nome = 'Atleta removido ' || r.n, email = null where pessoa_id = r.id;
  end loop;
  update public.membros set nome = 'Convidado', email = null where email = v_email;

  delete from auth.users where id = p_perfil;  -- leva junto perfil, dependentes, documentos e registros de abertura
end $$;

create function public.excluir_minha_conta() returns void language plpgsql security definer set search_path = '' as $$
declare v_adm boolean;
begin
  select admin into v_adm from public.perfis where id = auth.uid();
  if v_adm is null then raise exception 'Entre na sua conta para continuar.'; end if;
  if v_adm then raise exception 'Administradores não excluem a própria conta. Peça a outro administrador para mudar seu perfil antes.'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) a
      where jsonb_typeof(a) = 'object' and a ->> 'method' = 'password' and (a ->> 'timestamp')::numeric > extract(epoch from now()) - 600) then
    raise exception 'Digite sua senha de novo para excluir a conta.';
  end if;
  perform privado.apagar_conta(auth.uid());
end $$;

create function privado.pode_excluir(p_perfil uuid) returns void language plpgsql stable security definer set search_path = '' as $$
declare v_adm boolean;
begin
  perform privado.exige_admin();
  if p_perfil = auth.uid() then raise exception 'Você não pode excluir a própria conta por aqui.'; end if;
  select admin into v_adm from public.perfis where id = p_perfil;
  if v_adm is null then raise exception 'Esta pessoa não existe mais. Atualize a página.'; end if;
  if v_adm then raise exception 'Mude o perfil para associado antes de excluir.'; end if;
end $$;

-- Libera por um minuto, só para apagar, os arquivos da pessoa. Fica registrado como abertura, porque dá acesso a eles.
create function public.preparar_exclusao(p_perfil uuid) returns text[] language plpgsql security definer set search_path = '' as $$
declare v_nome text; v text[];
begin
  perform privado.pode_excluir(p_perfil);
  update public.perfis set saindo_em = now() where id = p_perfil;
  select nome into v_nome from public.pessoas where id = auth.uid();
  insert into public.aberturas (documento_id, pessoa_id, arquivo, caminho, quem, quem_nome)
    select d.id, coalesce(d.pessoa_id, p_perfil), coalesce(d.nome, 'arquivo sem registro'), o.name, auth.uid(), v_nome
    from storage.objects o left join public.documentos d on d.caminho = o.name where o.bucket_id = 'atestados' and split_part(o.name, '/', 1) = p_perfil::text;
  select coalesce(array_agg(name), '{}') into v from storage.objects where bucket_id = 'atestados' and split_part(name, '/', 1) = p_perfil::text;
  return v;
end $$;

create function public.excluir_pessoa(p_perfil uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.pode_excluir(p_perfil);
  perform privado.apagar_conta(p_perfil);
end $$;

create function privado.saindo(p_caminho text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfis where id::text = split_part(p_caminho, '/', 1) and saindo_em > now() - interval '1 minute')
$$;
drop policy "associado apaga atestado" on storage.objects;
create policy "dono ou exclusao da conta apaga atestado" on storage.objects for delete to authenticated
  using (bucket_id = 'atestados' and (split_part(name, '/', 1) = auth.uid()::text or (privado.abriu_agora(name) and privado.saindo(name))));

-- ================= Permissões =================
do $$ declare f text; v_app text[] := array['public.abrir_documento(uuid)', 'public.ver_aberturas()', 'public.mudar_perfil(uuid, text)', 'public.excluir_minha_conta()', 'public.preparar_exclusao(uuid)', 'public.excluir_pessoa(uuid)',
    'privado.abriu_agora(text)', 'privado.saindo(text)'];  -- as duas últimas são usadas nas regras dos arquivos
begin
  foreach f in array v_app || array['privado.com_codigo()', 'privado.apagar_conta(uuid)', 'privado.pode_excluir(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array v_app loop execute format('grant execute on function %s to authenticated', f); end loop;
end $$;

commit;
