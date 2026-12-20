-- Olimpíadas Empresariais: modalidades novas, torneios separados dos anuais, países numerados (Brasil 1, Brasil 2) e prova por ordem de chegada.
-- Como usar: no Supabase, "SQL Editor", cole o arquivo inteiro e clique em "Run" (uma vez só, depois do 0004).

begin;

alter table public.campeonatos add column evento text not null default 'anuais' check (evento in ('anuais', 'olimpiadas'));
alter table public.campeonatos add column por_pais int check (por_pais between 1 and 40);   -- vazio = sem limite
alter table public.equipes add column pais text check (length(pais) <= 24);
alter table public.equipes add column num int;
-- _d: em duplas, _e: por equipes, _i: individual
alter table public.campeonatos drop constraint campeonatos_modalidade_check;
alter table public.campeonatos add constraint campeonatos_modalidade_check
  check (modalidade ~ '^(campo|fut7|fut7l|futsal|volei|basquete|truco|poker|futebol|futebolf|areia|beach|(tenismesa|tenis)(_d)?|(atletismo|natacao|corrida|bike)(_e)?|extra[12](_d|_i)?)$');

create or replace function privado.tipo(p_modalidade text) returns text language sql immutable set search_path = '' as $$
  select case when p_modalidade in ('truco', 'areia', 'beach') or p_modalidade like '%\_d' then 'dupla' when p_modalidade like '%\_e' then 'equipe' when p_modalidade like '%\_i' then 'individual'
    when p_modalidade in ('poker', 'tenismesa', 'tenis', 'atletismo', 'natacao', 'corrida', 'bike') then 'individual' else 'equipe' end
$$;

create or replace function public.criar_campeonato(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform privado.exige_admin();
  if jsonb_array_length(p -> 'etapas') not between 1 and 24 then raise exception 'Use de 1 a 24 etapas.'; end if;
  insert into public.campeonatos (nome, modalidade, categoria, local, max, por_etapas, ranking, resto, regras, evento, por_pais)
  values (privado.limpo(p ->> 'nome'), p ->> 'modalidade', p ->> 'categoria', privado.limpo(p ->> 'local'), (p ->> 'max')::int, (p ->> 'porEtapas')::boolean,
    array(select x::int from jsonb_array_elements_text(p -> 'ranking') x), (p ->> 'resto')::int, trim(p ->> 'regras'), coalesce(p ->> 'evento', 'anuais'), (p ->> 'porPais')::int) returning id into v;
  insert into public.etapas (camp_id, n, data, insc_ate, cfg)
  select v, x.ordinality, (x.value ->> 'data')::date, (x.value ->> 'inscAte')::date, x.value -> 'cfg' from jsonb_array_elements(p -> 'etapas') with ordinality x;
  return v;
end $$;

-- Igual ao de antes, com o evento de cada torneio.
create or replace function public.carregar() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_eu uuid := auth.uid(); v_adm boolean := privado.admin(); v_email text := privado.meu_email(); v_meus uuid[];
begin
  if v_eu is null or not exists (select 1 from public.perfis where id = v_eu) then raise exception 'Entre na sua conta para continuar.'; end if;
  -- Quem ainda não foi aprovado só recebe os próprios dados.
  if not privado.aprovado() then
    return jsonb_build_object('eu', v_eu, 'usuarios', jsonb_build_array(privado.usuario(v_eu)), 'pessoas', '{}'::jsonb, 'camps', '[]'::jsonb);
  end if;
  select array_agg(id) into v_meus from public.pessoas where resp_id = v_eu;
  return jsonb_build_object(
    'eu', v_eu,
    'usuarios', case when v_adm then (select jsonb_agg(privado.usuario(id)) from public.perfis) else jsonb_build_array(privado.usuario(v_eu)) end,
    'pessoas', (select coalesce(jsonb_object_agg(p.id, p.nome), '{}') from public.pessoas p
                where p.id in (select pessoa_id from public.membros union select rep_id from public.equipes)),
    'camps', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'modalidade', c.modalidade, 'evento', c.evento, 'porPais', c.por_pais, 'categoria', c.categoria, 'local', c.local,
        'max', c.max, 'porEtapas', c.por_etapas, 'ranking', c.ranking, 'resto', c.resto, 'regras', c.regras, 'etapas',
        (select jsonb_agg(jsonb_build_object('id', e.id, 'n', e.n, 'data', e.data, 'inscAte', e.insc_ate, 'encerrada', e.encerrada, 'cfg', e.cfg, 'sorteio', e.sorteio, 'saidas', e.saidas,
            'res', (select coalesce(jsonb_object_agg(r.chave, r.dados || jsonb_build_object('ok', r.ok, 'ta', r.ta, 'tb', r.tb, 'seq', r.seq)), '{}') from public.resultados r where r.etapa_id = e.id),
            'equipes', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'pais', t.pais, 'rep', t.rep_id,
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

create or replace function public.ver_convite(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('camp', c.id, 'etapa', e.id, 'equipe', t.id, 'equipe_nome', t.nome, 'camp_nome', c.nome, 'modalidade', c.modalidade, 'evento', c.evento)
  from public.equipes t join public.etapas e on e.id = t.etapa_id join public.campeonatos c on c.id = e.camp_id where t.token = p_token
$$;

create function privado.sem_acento(p text) returns text language sql immutable set search_path = '' as
$$ select translate(lower(privado.limpo(p)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') $$;
revoke all on function privado.sem_acento(text) from public, anon, authenticated;

create or replace function public.inscrever(p_etapa uuid, p_nome text, p_pessoas uuid[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.etapas; c public.campeonatos; v_tipo text; v_adm boolean := privado.admin(); v uuid; v_id uuid; v_nome text := privado.limpo(p_nome); v_ps uuid[]; v_pais text; v_num int; v_tem int;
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
  if c.evento = 'olimpiadas' then
    -- o país (ou equipe) é obrigatório; "Brasil", "brasil" e "Brasil 2" são o mesmo, e a numeração é automática
    v_nome := regexp_replace(v_nome, '\s*\d+$', '');
    if length(v_nome) not between 2 and 24 then raise exception 'Escreva o país ou a equipe, com até 24 letras.'; end if;
    if v_tipo <> 'equipe' and cardinality(v_ps) = 0 then raise exception 'Escolha quem vai participar.'; end if;
    select t.pais into v_pais from public.equipes t join public.etapas x on x.id = t.etapa_id join public.campeonatos k on k.id = x.camp_id
      where k.evento = 'olimpiadas' and privado.sem_acento(t.pais) = privado.sem_acento(v_nome) order by t.criado_em limit 1;
    v_pais := coalesce(v_pais, upper(left(v_nome, 1)) || substr(v_nome, 2));
    select count(*) into v_tem from public.equipes where etapa_id = e.id and pais = v_pais;
    if c.por_pais is not null and v_tem + (case when v_tipo = 'individual' then cardinality(v_ps) else 1 end) > c.por_pais then
      raise exception '% já tem % de % vagas neste torneio.', v_pais, v_tem, c.por_pais; end if;
    select min(n) into v_num from generate_series(1, v_tem + 1) n where not exists (select 1 from public.equipes where etapa_id = e.id and pais = v_pais and num = n);
    v_nome := v_pais || case when v_tipo = 'individual' then '' else ' ' || v_num end;
  elsif v_tipo = 'equipe' then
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
      insert into public.equipes (etapa_id, rep_id, nome, pais) values (e.id, auth.uid(), v_nome, v_pais) returning id into v_id;
      insert into public.membros (equipe_id, etapa_id, pessoa_id, nome, st) select v_id, e.id, id, nome, 'ok' from public.pessoas where id = v;
    end loop;
  else
    insert into public.equipes (etapa_id, nome, rep_id, pais, num) values (e.id, v_nome, auth.uid(), v_pais, v_num) returning id into v_id;
    insert into public.membros (equipe_id, etapa_id, pessoa_id, nome, st) select v_id, e.id, id, nome, 'ok' from public.pessoas where id = any (v_ps) order by id <> resp_id, nome;
  end if;
  return v_id;
end $$;

-- Na ordem de saída o último que resta é o campeão; na ordem de chegada todos são marcados.
create or replace function public.marcar_saida(p_etapa uuid, p_equipe uuid) returns void language plpgsql security definer set search_path = '' as $$
declare e public.etapas; v_chegada boolean;
begin
  perform privado.exige_admin(); e := privado.travar(p_etapa);
  v_chegada := coalesce(e.cfg ->> 'sistema', '') = 'chegada';
  if e.sorteio is null or not (e.sorteio -> 'grupos' -> 0) ? p_equipe::text then raise exception 'Esta inscrição não está na disputa.'; end if;
  if p_equipe = any (e.saidas) then return; end if;
  if cardinality(e.saidas) >= jsonb_array_length(e.sorteio -> 'grupos' -> 0) - (case when v_chegada then 0 else 1 end) or coalesce((e.cfg ->> 'fim')::boolean, false) then raise exception 'A disputa já terminou.'; end if;
  update public.etapas set saidas = saidas || p_equipe where id = p_etapa;
end $$;

-- Encerra a prova quando alguém não completou, ou reabre.
create function public.encerrar_prova(p_etapa uuid, p_fim boolean) returns void language plpgsql security definer set search_path = '' as $$
declare e public.etapas;
begin
  perform privado.exige_admin(); e := privado.travar(p_etapa);
  if e.sorteio is null or coalesce(e.cfg ->> 'sistema', '') <> 'chegada' then raise exception 'Esta disputa não é por ordem de chegada.'; end if;
  if p_fim and cardinality(e.saidas) = 0 then raise exception 'Marque pelo menos quem chegou em 1º.'; end if;
  update public.etapas set cfg = case when p_fim then cfg || '{"fim": true}' else cfg - 'fim' end where id = p_etapa;
end $$;
revoke all on function public.encerrar_prova(uuid, boolean) from public, anon, authenticated;
grant execute on function public.encerrar_prova(uuid, boolean) to authenticated;

commit;
