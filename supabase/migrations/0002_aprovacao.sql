-- Cada cadastro novo espera a aprovação da administração.
-- Como usar: no Supabase, "SQL Editor", cole o arquivo inteiro e clique em "Run" (uma vez só, depois do 0001).

begin;

alter table public.perfis add column situacao text not null default 'pendente' check (situacao in ('pendente', 'ok', 'recusado'));
alter table public.perfis add column avaliado_por uuid references public.perfis (id) on delete set null;
alter table public.perfis add column avaliado_em timestamptz;
update public.perfis set situacao = 'ok' where admin;

create function privado.aprovado() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.perfis where id = auth.uid() and situacao = 'ok') $$;

create or replace function privado.admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.perfis where id = auth.uid() and admin and situacao = 'ok') $$;

-- Todas as ações do associado passam por aqui.
create or replace function privado.exige_conta() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v text;
begin
  select situacao into v from public.perfis where id = auth.uid();
  if v is null then raise exception 'Entre na sua conta para continuar.'; end if;
  if v <> 'ok' then raise exception 'Seu cadastro ainda não foi aprovado pela organização.'; end if;
  return auth.uid();
end $$;

create or replace function privado.usuario(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'nome', p.nome, 'nasc', p.nasc, 'matricula', f.matricula, 'admin', f.admin, 'situacao', f.situacao, 'email', lower(u.email), 'docs', privado.docs(f.id),
    'dependentes', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'nasc', d.nasc, 'parentesco', d.parentesco, 'docs', privado.docs(d.id)) order by d.criado_em), '[]')
                    from public.pessoas d where d.resp_id = f.id and d.id <> f.id))
  from public.perfis f join public.pessoas p on p.id = f.id join auth.users u on u.id = f.id where f.id = p_id
$$;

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

create or replace function public.buscar_pessoas(p_busca text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v text := translate(lower(privado.limpo(p_busca)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc');
begin
  perform privado.exige_conta();
  if length(v) < 3 then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'nome', x.nome, 'dep', x.dep)), '[]') from (
    select p.id, p.nome, p.id <> p.resp_id dep from public.pessoas p join public.perfis f on f.id = p.resp_id
    where not f.admin and f.situacao = 'ok' and strpos(translate(lower(p.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), v) > 0 order by p.nome limit 6) x);
end $$;

create function public.avaliar_cadastro(p_perfil uuid, p_situacao text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_admin();
  if p_situacao not in ('ok', 'recusado') then raise exception 'Situação inválida.'; end if;
  update public.perfis set situacao = p_situacao, avaliado_por = auth.uid(), avaliado_em = now() where id = p_perfil and not admin;
  if not found then raise exception 'Este cadastro não pode ser mudado.'; end if;
end $$;

revoke all on function public.avaliar_cadastro(uuid, text) from public, anon, authenticated;
grant execute on function public.avaliar_cadastro(uuid, text) to authenticated;
revoke all on function privado.aprovado() from public, anon, authenticated;
grant execute on function privado.aprovado() to authenticated;   -- usada na regra dos arquivos, abaixo

drop policy "associado envia atestado" on storage.objects;
create policy "associado envia atestado" on storage.objects for insert to authenticated with check (bucket_id = 'atestados' and split_part(name, '/', 1) = auth.uid()::text and privado.aprovado());

commit;
