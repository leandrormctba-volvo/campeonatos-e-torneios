-- A organização pode excluir uma etapa de um torneio por etapas.
-- Como usar: no Supabase, "SQL Editor", cole o arquivo inteiro e clique em "Run" (uma vez só, depois do 0002).

begin;

-- Apaga também as inscrições e os resultados da etapa. As etapas seguintes mudam de número.
create function public.excluir_etapa(p_etapa uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_camp uuid; v_n int; r record;
begin
  perform privado.exige_admin();
  select camp_id into v_camp from public.etapas where id = p_etapa;
  if v_camp is null then raise exception 'Esta etapa não existe mais. Atualize a página.'; end if;
  perform 1 from public.campeonatos where id = v_camp for update;
  if (select count(*) from public.etapas where camp_id = v_camp) < 2 then raise exception 'Esta é a única etapa. Para apagar tudo, exclua o torneio.'; end if;
  delete from public.etapas where id = p_etapa returning n into v_n;
  for r in select id from public.etapas where camp_id = v_camp and n > v_n order by n loop
    update public.etapas set n = n - 1 where id = r.id;
  end loop;
end $$;

revoke all on function public.excluir_etapa(uuid) from public, anon, authenticated;
grant execute on function public.excluir_etapa(uuid) to authenticated;

commit;
