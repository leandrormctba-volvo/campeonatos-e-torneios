-- Campeonatos e Torneios: banco de dados e regras de acesso.
-- Como usar: no Supabase, abra "SQL Editor", cole este arquivo inteiro e clique em "Run" (uma vez só).
--
-- Regra geral: as tabelas ficam fechadas para o aplicativo. Ele só conversa com o banco pelas funções
-- deste arquivo, e cada função confere quem está pedindo.

begin;

create schema privado;   -- funções de apoio, que o aplicativo não consegue chamar direto

-- ================= Tabelas =================
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  matricula text not null unique check (matricula ~ '^[A-Z0-9./-]{1,20}$'),
  admin boolean not null default false,
  criado_em timestamptz not null default now()
);

-- O associado e os dependentes. A pessoa do próprio associado tem o mesmo id da conta.
create table public.pessoas (
  id uuid primary key default gen_random_uuid(),
  resp_id uuid not null references public.perfis (id) on delete cascade,
  nome text not null check (length(nome) between 3 and 100),
  nasc date not null check (nasc >= '1900-01-01'),
  parentesco text check (length(parentesco) <= 30),          -- vazio = é o próprio associado
  criado_em timestamptz not null default now()
);
create index on public.pessoas (resp_id);

-- Atestados são dados de saúde: só o dono e a administração veem.
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null references public.pessoas (id) on delete cascade,
  nome text not null check (length(nome) between 1 and 150),
  tipo text not null default 'Atestado médico',
  caminho text not null unique,
  situacao text not null default 'analise' check (situacao in ('analise', 'ok', 'nao')),
  avaliado_por uuid references public.perfis (id) on delete set null,
  avaliado_em timestamptz,
  criado_em timestamptz not null default now()
);
create index on public.documentos (pessoa_id);

create table public.campeonatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(nome) between 3 and 60),
  modalidade text not null check (modalidade in ('campo','fut7','fut7l','futsal','volei','basquete','truco','poker')),
  categoria text not null check (categoria in ('Masculino','Feminino','Misto / livre')),
  local text not null check (length(local) between 1 and 80),
  max int not null check (max between 1 and 40),
  por_etapas boolean not null default false,
  ranking int[] not null,
  resto int not null default 4 check (resto between 0 and 999),
  regras text not null default '' check (length(regras) <= 400),
  criado_em timestamptz not null default now()
);

create table public.etapas (
  id uuid primary key default gen_random_uuid(),
  camp_id uuid not null references public.campeonatos (id) on delete cascade,
  n int not null check (n between 1 and 60),
  data date not null,
  insc_ate date not null,
  encerrada boolean not null default false,
  cfg jsonb not null default '{}',
  sorteio jsonb,
  saidas uuid[] not null default '{}',
  check (insc_ate <= data),
  unique (camp_id, n)
);

create table public.equipes (
  id uuid primary key default gen_random_uuid(),
  etapa_id uuid not null references public.etapas (id) on delete cascade,
  nome text not null default '' check (length(nome) <= 30),
  rep_id uuid references public.perfis (id) on delete set null,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  criado_em timestamptz not null default clock_timestamp()
);
create index on public.equipes (etapa_id);

create table public.membros (
  id bigint generated always as identity primary key,
  equipe_id uuid not null references public.equipes (id) on delete cascade,
  etapa_id uuid not null references public.etapas (id) on delete cascade,
  pessoa_id uuid references public.pessoas (id) on delete set null,
  nome text not null default '' check (length(nome) <= 100),  -- nome na hora da inscrição
  email text check (length(email) <= 200),                    -- convite para quem ainda não tem cadastro
  aberto boolean not null default false,                      -- vaga que qualquer pessoa com o link pode ocupar
  st text not null default 'pend' check (st in ('ok', 'pend', 'nao')),
  unique (equipe_id, pessoa_id)
);
create index on public.membros (equipe_id);
create index on public.membros (pessoa_id);
create index on public.membros (email) where email is not null;
-- Ninguém joga em duas equipes na mesma etapa, nem com dois toques ao mesmo tempo.
create unique index membro_uma_vez on public.membros (etapa_id, pessoa_id) where st = 'ok';

create sequence public.ordem_resultado;
create table public.resultados (
  etapa_id uuid not null references public.etapas (id) on delete cascade,
  chave text not null check (length(chave) <= 30),
  ta uuid not null,
  tb uuid not null,
  ok boolean not null default false,
  seq bigint not null default 0,          -- ordem em que os jogos terminaram: decide a colocação de quem sai
  dados jsonb not null default '{}',
  lancado_por uuid references public.perfis (id) on delete set null,
  lancado_em timestamptz not null default now(),
  primary key (etapa_id, chave)
);

-- ================= Funções de apoio =================
create function privado.admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.perfis where id = auth.uid() and admin) $$;

create function privado.exige_conta() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.perfis where id = auth.uid()) then raise exception 'Entre na sua conta para continuar.'; end if;
  return auth.uid();
end $$;

create function privado.exige_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin if not privado.admin() then raise exception 'Só a administração pode fazer isso.'; end if; end $$;

-- E-mail só vale para receber convite depois de confirmado.
create function privado.meu_email() returns text language sql stable security definer set search_path = '' as
$$ select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null $$;

create function privado.hoje() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create function privado.tipo(p_modalidade text) returns text language sql immutable set search_path = '' as
$$ select case p_modalidade when 'truco' then 'dupla' when 'poker' then 'individual' else 'equipe' end $$;

create function privado.aberta(p_etapa uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select e.sorteio is null and not e.encerrada and privado.hoje() <= e.insc_ate
    and not exists (select 1 from public.etapas a where a.camp_id = e.camp_id and a.n < e.n and a.sorteio is null)
  from public.etapas e where e.id = p_etapa
$$;

-- Trava a etapa durante a inscrição, para duas pessoas não ocuparem a mesma vaga.
create function privado.travar(p_etapa uuid) returns public.etapas language plpgsql security definer set search_path = '' as $$
declare e public.etapas;
begin
  select * into e from public.etapas where id = p_etapa for update;
  if not found then raise exception 'Este torneio não existe mais. Atualize a página.'; end if;
  return e;
end $$;

create function privado.nome_livre(p_etapa uuid, p_pessoas uuid[], p_menos uuid) returns void language plpgsql stable security definer set search_path = '' as $$
declare v text;
begin
  select p.nome into v from public.membros m join public.pessoas p on p.id = m.pessoa_id
  where m.etapa_id = p_etapa and m.st = 'ok' and m.pessoa_id = any (p_pessoas) and m.equipe_id is distinct from p_menos limit 1;
  if found then raise exception '% já está em outra inscrição.', v; end if;
end $$;

-- Quem cuida da equipe: o representante, enquanto as inscrições estão abertas, ou a administração, até o sorteio.
create function privado.cuidar_equipe(p_equipe uuid) returns public.equipes language plpgsql security definer set search_path = '' as $$
declare t public.equipes; e public.etapas;
begin
  perform privado.exige_conta();
  select * into t from public.equipes where id = p_equipe;
  if not found then raise exception 'Esta inscrição não existe mais. Atualize a página.'; end if;
  if t.rep_id is distinct from auth.uid() and not privado.admin() then raise exception 'Só o representante pode mudar esta inscrição.'; end if;
  e := privado.travar(t.etapa_id);
  if e.sorteio is not null then raise exception 'O sorteio já foi feito.'; end if;
  if not privado.admin() and not privado.aberta(e.id) then raise exception 'As inscrições já foram encerradas.'; end if;
  return t;
end $$;

create function privado.limpo(p text) returns text language sql immutable set search_path = '' as
$$ select trim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')) $$;

-- Conta nova. Ninguém nasce administrador, mesmo que tente mandar isso no cadastro.
create function privado.ao_criar_conta() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, matricula) values (new.id, upper(trim(coalesce(new.raw_user_meta_data ->> 'matricula', ''))));
  insert into public.pessoas (id, resp_id, nome, nasc) values (new.id, new.id, privado.limpo(new.raw_user_meta_data ->> 'nome'), (new.raw_user_meta_data ->> 'nasc')::date);
  return new;
end $$;
create trigger ao_criar_conta after insert on auth.users for each row execute function privado.ao_criar_conta();

-- ================= Leitura =================
create function privado.docs(p_pessoa uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'tipo', tipo, 'caminho', caminho, 'st', situacao,
    'em', (criado_em at time zone 'America/Sao_Paulo')::date) order by criado_em), '[]') from public.documentos where pessoa_id = p_pessoa
$$;

create function privado.usuario(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'nome', p.nome, 'nasc', p.nasc, 'matricula', f.matricula, 'admin', f.admin, 'email', lower(u.email), 'docs', privado.docs(f.id),
    'dependentes', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'nasc', d.nasc, 'parentesco', d.parentesco, 'docs', privado.docs(d.id)) order by d.criado_em), '[]')
                    from public.pessoas d where d.resp_id = f.id and d.id <> f.id))
  from public.perfis f join public.pessoas p on p.id = f.id join auth.users u on u.id = f.id where f.id = p_id
$$;

-- Tudo o que a pessoa pode ver. E-mails convidados e links só aparecem para quem cuida da equipe ou foi convidado.
create function public.carregar() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_eu uuid := privado.exige_conta(); v_adm boolean := privado.admin(); v_email text := privado.meu_email(); v_meus uuid[];
begin
  select array_agg(id) into v_meus from public.pessoas where resp_id = v_eu;
  return jsonb_build_object(
    'eu', v_eu,
    'usuarios', case when v_adm then (select jsonb_agg(privado.usuario(id)) from public.perfis) else jsonb_build_array(privado.usuario(v_eu)) end,
    'pessoas', (select coalesce(jsonb_object_agg(p.id, p.nome), '{}') from public.pessoas p
                where p.id in (select pessoa_id from public.membros union select rep_id from public.equipes)),
    'camps', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'modalidade', c.modalidade, 'categoria', c.categoria, 'local', c.local,
        'max', c.max, 'porEtapas', c.por_etapas, 'ranking', c.ranking, 'resto', c.resto, 'regras', c.regras, 'etapas',
        (select jsonb_agg(jsonb_build_object('id', e.id, 'n', e.n, 'data', e.data, 'inscAte', e.insc_ate, 'encerrada', e.encerrada, 'cfg', e.cfg, 'sorteio', e.sorteio, 'saidas', e.saidas,
            'res', (select coalesce(jsonb_object_agg(r.chave, r.dados || jsonb_build_object('ok', r.ok, 'ta', r.ta, 'tb', r.tb, 'seq', r.seq)), '{}') from public.resultados r where r.etapa_id = e.id),
            'equipes', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'rep', t.rep_id,
                'token', case when v_adm or t.rep_id = v_eu or x.convidado then t.token end, 'membros', x.lista) order by t.criado_em, t.id), '[]')
              from public.equipes t cross join lateral (
                select coalesce(bool_or(m.st = 'pend' and (m.pessoa_id = any (v_meus) or m.email = v_email)), false) convidado,
                  coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'pid', m.pessoa_id, 'nome', m.nome, 'st', m.st, 'aberto', m.aberto,
                    'email', case when v_adm or t.rep_id = v_eu or m.email = v_email then m.email end) order by m.id), '[]') lista
                from public.membros m where m.equipe_id = t.id) x
              where t.etapa_id = e.id)
          ) order by e.n) from public.etapas e where e.camp_id = c.id)
      ) order by c.criado_em desc), '[]') from public.campeonatos c));
end $$;

-- Busca de pessoas para montar a equipe. Devolve só o nome.
create function public.buscar_pessoas(p_busca text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v text := translate(lower(privado.limpo(p_busca)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc');
begin
  perform privado.exige_conta();
  if length(v) < 3 then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nome', x.nome, 'dep', x.dep)), '[]') from (
    select p.id, p.nome, p.id <> p.resp_id dep from public.pessoas p join public.perfis f on f.id = p.resp_id
    where not f.admin and strpos(translate(lower(p.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), v) > 0 order by p.nome limit 6) x);
end $$;

-- Quem tem o link vê para qual equipe é o convite, mesmo antes de entrar.
create function public.ver_convite(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('camp', c.id, 'etapa', e.id, 'equipe', t.id, 'equipe_nome', t.nome, 'camp_nome', c.nome, 'modalidade', c.modalidade)
  from public.equipes t join public.etapas e on e.id = t.etapa_id join public.campeonatos c on c.id = e.camp_id where t.token = p_token
$$;

-- ================= Ações do associado =================
create function public.novo_dependente(p_nome text, p_nasc date, p_parentesco text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform privado.exige_conta();
  if strpos(privado.limpo(p_nome), ' ') = 0 then raise exception 'Escreva o nome completo, com sobrenome.'; end if;
  if p_nasc is null or p_nasc > privado.hoje() then raise exception 'Confira a data de nascimento.'; end if;
  if (select count(*) from public.pessoas where resp_id = auth.uid()) > 15 then raise exception 'Limite de 15 dependentes.'; end if;
  insert into public.pessoas (resp_id, nome, nasc, parentesco) values (auth.uid(), privado.limpo(p_nome), p_nasc, coalesce(nullif(trim(p_parentesco), ''), 'Outro')) returning id into v;
  return v;
end $$;

create function public.remover_dependente(p_pessoa uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_conta();
  if not exists (select 1 from public.pessoas where id = p_pessoa and resp_id = auth.uid() and id <> resp_id) then raise exception 'Dependente não encontrado.'; end if;
  if exists (select 1 from public.membros where pessoa_id = p_pessoa and st <> 'nao') then raise exception 'Este dependente está inscrito em um torneio e não pode ser removido.'; end if;
  if exists (select 1 from public.documentos where pessoa_id = p_pessoa) then raise exception 'Remova antes os documentos deste dependente.'; end if;
  delete from public.pessoas where id = p_pessoa;
end $$;

-- O arquivo já foi enviado para a pasta da pessoa; aqui ele entra na lista.
create function public.registrar_documento(p_pessoa uuid, p_nome text, p_caminho text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_conta();
  if not exists (select 1 from public.pessoas where id = p_pessoa and resp_id = auth.uid()) then raise exception 'Esta pessoa não é da sua conta.'; end if;
  if split_part(p_caminho, '/', 1) <> auth.uid()::text or not exists (select 1 from storage.objects where bucket_id = 'atestados' and name = p_caminho) then raise exception 'O arquivo não chegou. Envie de novo.'; end if;
  if (select count(*) from public.documentos where pessoa_id = p_pessoa) >= 10 then raise exception 'Limite de 10 documentos por pessoa. Remova um antigo.'; end if;
  insert into public.documentos (pessoa_id, nome, caminho) values (p_pessoa, left(p_nome, 150), p_caminho);
end $$;

create function public.remover_documento(p_documento uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_conta();
  delete from public.documentos d using public.pessoas p where d.id = p_documento and p.id = d.pessoa_id and p.resp_id = auth.uid();
  if not found then raise exception 'Documento não encontrado.'; end if;
end $$;

create function public.inscrever(p_etapa uuid, p_nome text, p_pessoas uuid[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.etapas; c public.campeonatos; v_tipo text; v_adm boolean := privado.admin(); v uuid; v_id uuid; v_nome text := privado.limpo(p_nome); v_ps uuid[];
begin
  perform privado.exige_conta();
  e := privado.travar(p_etapa);
  select * into c from public.campeonatos where id = e.camp_id;
  v_tipo := privado.tipo(c.modalidade);
  select coalesce(array_agg(distinct x), '{}') into v_ps from unnest(p_pessoas) x where x is not null;
  if e.sorteio is not null then raise exception 'O sorteio já foi feito.'; end if;
  if not v_adm and not privado.aberta(e.id) then raise exception 'As inscrições já foram encerradas.'; end if;
  if (select count(*) from public.pessoas where id = any (v_ps) and (v_adm or resp_id = auth.uid())) <> cardinality(v_ps) then raise exception 'Você só pode inscrever você e seus dependentes.'; end if;
  if not v_adm and (select count(*) from public.equipes where etapa_id = e.id and rep_id = auth.uid()) >= 10 then raise exception 'Você chegou ao limite de inscrições neste torneio.'; end if;
  if v_tipo = 'equipe' then
    if length(v_nome) < 2 then raise exception 'Escreva o nome da equipe.'; end if;
    if exists (select 1 from public.equipes where etapa_id = e.id and lower(nome) = lower(v_nome)) then raise exception 'Já existe uma equipe com este nome.'; end if;
  else
    v_nome := '';
    if cardinality(v_ps) = 0 then raise exception 'Escolha quem vai participar.'; end if;
  end if;
  if v_tipo <> 'individual' and cardinality(v_ps) > c.max then raise exception 'O limite é de % pessoas.', c.max; end if;
  perform privado.nome_livre(e.id, v_ps, null);
  if v_tipo = 'individual' then
    foreach v in array v_ps loop
      insert into public.equipes (etapa_id, rep_id) values (e.id, auth.uid()) returning id into v_id;
      insert into public.membros (equipe_id, etapa_id, pessoa_id, nome, st) select v_id, e.id, id, nome, 'ok' from public.pessoas where id = v;
    end loop;
  else
    insert into public.equipes (etapa_id, nome, rep_id) values (e.id, v_nome, auth.uid()) returning id into v_id;
    insert into public.membros (equipe_id, etapa_id, pessoa_id, nome, st) select v_id, e.id, id, nome, 'ok' from public.pessoas where id = any (v_ps) order by id <> resp_id, nome;
  end if;
  return v_id;
end $$;

create function public.adicionar_membro(p_equipe uuid, p_pessoa uuid, p_nome text, p_email text) returns void language plpgsql security definer set search_path = '' as $$
declare t public.equipes; c public.campeonatos; p public.pessoas; v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  t := privado.cuidar_equipe(p_equipe);
  select x.* into c from public.campeonatos x join public.etapas e on e.camp_id = x.id where e.id = t.etapa_id;
  if (select count(*) from public.membros where equipe_id = t.id and st <> 'nao') >= c.max then raise exception 'Não há mais vagas.'; end if;
  if p_pessoa is not null then
    select * into p from public.pessoas where id = p_pessoa;
    if not found then raise exception 'Pessoa não encontrada.'; end if;
    perform privado.nome_livre(t.etapa_id, array[p.id], t.id);
    delete from public.membros where equipe_id = t.id and pessoa_id = p.id and st = 'nao';
    if exists (select 1 from public.membros where equipe_id = t.id and pessoa_id = p.id) then raise exception '% já está na lista.', p.nome; end if;
    insert into public.membros (equipe_id, etapa_id, pessoa_id, nome, st) values (t.id, t.etapa_id, p.id, p.nome, case when p.resp_id = auth.uid() then 'ok' else 'pend' end);
  else
    if length(privado.limpo(p_nome)) < 2 then raise exception 'Escreva o nome da pessoa.'; end if;
    if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Confira o e-mail.'; end if;
    if v_email is not null and exists (select 1 from public.membros where equipe_id = t.id and email = v_email and st = 'pend') then raise exception 'Este e-mail já foi convidado.'; end if;
    insert into public.membros (equipe_id, etapa_id, nome, email, aberto) values (t.id, t.etapa_id, left(privado.limpo(p_nome), 100), v_email, v_email is null);
  end if;
end $$;

create function public.remover_membro(p_membro bigint) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select equipe_id into v from public.membros where id = p_membro;
  perform privado.cuidar_equipe(v);
  delete from public.membros where id = p_membro;
end $$;

create function public.cancelar_inscricao(p_equipe uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.cuidar_equipe(p_equipe);
  delete from public.equipes where id = p_equipe;
end $$;

create function public.aceitar_convite(p_token text, p_pessoas uuid[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare t public.equipes; e public.etapas; c public.campeonatos; v_meus uuid[]; v_ps uuid[]; v_pend bigint[]; v_email text := privado.meu_email(); v_ocupados int;
begin
  perform privado.exige_conta();
  select * into t from public.equipes where token = p_token;
  if not found then raise exception 'Este link não vale mais. Peça um novo a quem convidou você.'; end if;
  e := privado.travar(t.etapa_id);
  select * into c from public.campeonatos where id = e.camp_id;
  if privado.tipo(c.modalidade) = 'individual' then raise exception 'Este torneio é individual.'; end if;
  if e.sorteio is not null then raise exception 'O sorteio já foi feito. Fale com a organização.'; end if;
  select array_agg(id) into v_meus from public.pessoas where resp_id = auth.uid();
  select coalesce(array_agg(distinct x), '{}') into v_ps from unnest(p_pessoas) x where x is not null;
  if cardinality(v_ps) = 0 then raise exception 'Escolha quem vai participar.'; end if;
  if not v_ps <@ v_meus then raise exception 'Você só pode inscrever você e seus dependentes.'; end if;
  select coalesce(array_agg(id), '{}') into v_pend from public.membros where equipe_id = t.id and st = 'pend' and (pessoa_id = any (v_meus) or email = v_email);
  if cardinality(v_pend) = 0 then
    select coalesce(array_agg(id), '{}') into v_pend from (select id from public.membros where equipe_id = t.id and st = 'pend' and aberto order by id limit 1) x;
  end if;
  if cardinality(v_pend) = 0 and not privado.aberta(e.id) then raise exception 'As inscrições já foram encerradas.'; end if;
  select count(*) into v_ocupados from public.membros where equipe_id = t.id and st <> 'nao' and not (id = any (v_pend)) and not (pessoa_id is not null and pessoa_id = any (v_ps));
  if v_ocupados + cardinality(v_ps) > c.max then raise exception 'Não há vaga para todos. Escolha menos pessoas.'; end if;
  perform privado.nome_livre(e.id, v_ps, t.id);
  delete from public.membros where equipe_id = t.id and (id = any (v_pend) or (st = 'nao' and (pessoa_id = any (v_meus) or email = v_email)));
  insert into public.membros (equipe_id, etapa_id, pessoa_id, nome, st) select t.id, e.id, id, nome, 'ok' from public.pessoas where id = any (v_ps)
  on conflict (equipe_id, pessoa_id) do nothing;
  return t.id;
end $$;

create function public.recusar_convite(p_token text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_conta();
  update public.membros m set st = 'nao' from public.equipes t join public.etapas e on e.id = t.etapa_id
  where t.token = p_token and m.equipe_id = t.id and e.sorteio is null and m.st = 'pend'
    and (m.pessoa_id in (select id from public.pessoas where resp_id = auth.uid()) or m.email = privado.meu_email());
end $$;

-- ================= Ações da administração =================
create function public.criar_campeonato(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform privado.exige_admin();
  if jsonb_array_length(p -> 'etapas') not between 1 and 24 then raise exception 'Use de 1 a 24 etapas.'; end if;
  insert into public.campeonatos (nome, modalidade, categoria, local, max, por_etapas, ranking, resto, regras)
  values (privado.limpo(p ->> 'nome'), p ->> 'modalidade', p ->> 'categoria', privado.limpo(p ->> 'local'), (p ->> 'max')::int, (p ->> 'porEtapas')::boolean,
    array(select x::int from jsonb_array_elements_text(p -> 'ranking') x), (p ->> 'resto')::int, trim(p ->> 'regras')) returning id into v;
  insert into public.etapas (camp_id, n, data, insc_ate, cfg)
  select v, x.ordinality, (x.value ->> 'data')::date, (x.value ->> 'inscAte')::date, x.value -> 'cfg' from jsonb_array_elements(p -> 'etapas') with ordinality x;
  return v;
end $$;

create function public.nova_etapa(p_camp uuid, p_data date, p_insc_ate date, p_cfg jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  if not (select por_etapas from public.campeonatos where id = p_camp) then raise exception 'Este campeonato não é por etapas.'; end if;
  insert into public.etapas (camp_id, n, data, insc_ate, cfg) select p_camp, max(n) + 1, p_data, p_insc_ate, p_cfg from public.etapas where camp_id = p_camp;
end $$;

create function public.excluir_campeonato(p_camp uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform privado.exige_admin(); delete from public.campeonatos where id = p_camp; end $$;

create function public.mudar_etapa(p_etapa uuid, p_data date, p_insc_ate date, p_encerrada boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  if (privado.travar(p_etapa)).sorteio is not null then raise exception 'O sorteio já foi feito.'; end if;
  if p_insc_ate > p_data then raise exception 'As inscrições precisam terminar antes da data do torneio.'; end if;
  update public.etapas set data = p_data, insc_ate = p_insc_ate, encerrada = p_encerrada where id = p_etapa;
end $$;

create function public.mudar_pontos(p_camp uuid, p_ranking int[], p_resto int) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  if cardinality(p_ranking) not between 1 and 60 or exists (select 1 from unnest(p_ranking) x where x is null or x not between 0 and 999) then raise exception 'Confira os pontos.'; end if;
  update public.campeonatos set ranking = p_ranking, resto = p_resto where id = p_camp;
end $$;

-- O aplicativo embaralha; o banco confere se todas as equipes são mesmo desta etapa e se nenhuma se repete.
create function public.gravar_sorteio(p_etapa uuid, p_cfg jsonb, p_grupos jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid[];
begin
  perform privado.exige_admin();
  if (privado.travar(p_etapa)).sorteio is not null then raise exception 'O sorteio já foi feito por outra pessoa. Atualize a página.'; end if;
  select array_agg(x::uuid) into v from jsonb_array_elements(p_grupos) g, jsonb_array_elements_text(g) x;
  if coalesce(cardinality(v), 0) < 2 then raise exception 'São necessários pelo menos 2 inscritos para sortear.'; end if;
  if (select count(distinct x) from unnest(v) x join public.equipes t on t.id = x and t.etapa_id = p_etapa) <> cardinality(v) then raise exception 'As inscrições mudaram. Atualize a página e sorteie de novo.'; end if;
  delete from public.resultados where etapa_id = p_etapa;
  update public.etapas set cfg = p_cfg, saidas = '{}', encerrada = true, sorteio = jsonb_build_object('grupos', p_grupos, 'em', (extract(epoch from now()) * 1000)::bigint) where id = p_etapa;
end $$;

create function public.desfazer_sorteio(p_etapa uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin(); perform privado.travar(p_etapa);
  delete from public.resultados where etapa_id = p_etapa;
  update public.etapas set sorteio = null, saidas = '{}' where id = p_etapa;
end $$;

create function public.marcar_saida(p_etapa uuid, p_equipe uuid) returns void language plpgsql security definer set search_path = '' as $$
declare e public.etapas;
begin
  perform privado.exige_admin(); e := privado.travar(p_etapa);
  if e.sorteio is null or not (e.sorteio -> 'grupos' -> 0) ? p_equipe::text then raise exception 'Esta inscrição não está na disputa.'; end if;
  if p_equipe = any (e.saidas) then return; end if;
  if cardinality(e.saidas) >= jsonb_array_length(e.sorteio -> 'grupos' -> 0) - 1 then raise exception 'A disputa já terminou.'; end if;
  update public.etapas set saidas = saidas || p_equipe where id = p_etapa;
end $$;

create function public.desfazer_saida(p_etapa uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin(); perform privado.travar(p_etapa);
  update public.etapas set saidas = saidas[1:cardinality(saidas) - 1] where id = p_etapa and cardinality(saidas) > 0;
end $$;

create function public.lancar_resultado(p_etapa uuid, p_chave text, p_ta uuid, p_tb uuid, p_ok boolean, p_dados jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  if (privado.travar(p_etapa)).sorteio is null then raise exception 'O sorteio foi desfeito. Atualize a página.'; end if;
  if (select count(*) from public.equipes where etapa_id = p_etapa and id in (p_ta, p_tb)) <> 2 then raise exception 'As equipes deste jogo mudaram. Atualize a página.'; end if;
  insert into public.resultados as r (etapa_id, chave, ta, tb, ok, seq, dados, lancado_por)
  values (p_etapa, p_chave, p_ta, p_tb, p_ok, case when p_ok then nextval('public.ordem_resultado') else 0 end, p_dados, auth.uid())
  on conflict (etapa_id, chave) do update set ta = excluded.ta, tb = excluded.tb, ok = excluded.ok, dados = excluded.dados, lancado_por = excluded.lancado_por, lancado_em = now(),
    seq = case when excluded.ok and r.ok and r.ta = excluded.ta and r.tb = excluded.tb then r.seq else excluded.seq end;   -- corrigir um placar não muda a ordem de saída
end $$;

create function public.avaliar_documento(p_documento uuid, p_situacao text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  update public.documentos set situacao = p_situacao, avaliado_por = auth.uid(), avaliado_em = now() where id = p_documento;
end $$;

-- ================= Permissões =================
do $$ declare r record; begin
  for r in select tablename t from pg_tables where schemaname = 'public' and tablename in ('perfis','pessoas','documentos','campeonatos','etapas','equipes','membros','resultados') loop
    execute format('alter table public.%I enable row level security', r.t);
    execute format('revoke all on public.%I from public, anon, authenticated', r.t);
  end loop;
  revoke all on sequence public.ordem_resultado from public, anon, authenticated;
  for r in select p.oid::regprocedure f, n.nspname s from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' or (n.nspname = 'public' and p.proname in ('carregar','buscar_pessoas','ver_convite','novo_dependente','remover_dependente','registrar_documento','remover_documento','inscrever',
      'adicionar_membro','remover_membro','cancelar_inscricao','aceitar_convite','recusar_convite','criar_campeonato','nova_etapa','excluir_campeonato','mudar_etapa','mudar_pontos','gravar_sorteio',
      'desfazer_sorteio','marcar_saida','desfazer_saida','lancar_resultado','avaliar_documento')) loop
    execute format('revoke all on function %s from public, anon, authenticated', r.f);
    if r.s = 'public' then execute format('grant execute on function %s to authenticated', r.f); end if;
  end loop;
end $$;
grant execute on function public.ver_convite(text) to anon;
grant usage on schema privado to authenticated;
grant execute on function privado.admin() to authenticated;   -- usada na regra dos arquivos, abaixo

-- ================= Arquivos (atestados) =================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('atestados', 'atestados', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
-- Cada associado tem uma pasta com o id da conta.
create policy "associado envia atestado" on storage.objects for insert to authenticated with check (bucket_id = 'atestados' and split_part(name, '/', 1) = auth.uid()::text);
create policy "dono e administracao leem atestado" on storage.objects for select to authenticated using (bucket_id = 'atestados' and (split_part(name, '/', 1) = auth.uid()::text or privado.admin()));
create policy "associado apaga atestado" on storage.objects for delete to authenticated using (bucket_id = 'atestados' and split_part(name, '/', 1) = auth.uid()::text);

commit;
